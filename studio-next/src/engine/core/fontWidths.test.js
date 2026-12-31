import { describe, expect, it } from "vitest";
import { MEASURED, STEP, byWidth, familyOf, fittedMetrics, rolesByFamily, styleClass, textStyles } from "./fontWidths.js";
import { isCapsText, overhangOf, textWidth } from "./fitText.js";

describe("measured width tables (fontWidths.js)", () => {
  it("tells bold italic, bold, italic and roman apart as the estimates do", () => {
    expect(styleClass(false, 400)).toBe("roman");
    expect(styleClass(false, 500)).toBe("roman");
    expect(styleClass(true, 400)).toBe("italic");
    expect(styleClass(true, 600)).toBe("boldItalic");
    expect(styleClass(false, 600)).toBe("bold");
    expect(styleClass(false, 700)).toBe("bold");
  });
  it("measures printable ASCII and every Latin-1 and Latin Extended-A letter", () => {
    for (const c of "Aaz09 .,&'-éñ—") expect(MEASURED).toContain(c);
    // names from Indonesia, the Netherlands, Turkey, Poland, Spain, France, Romania...
    for (let c = 0xc0; c <= 0x17f; c++) if (c !== 0xd7 && c !== 0xf7) expect(MEASURED, `U+${c.toString(16)}`).toContain(String.fromCharCode(c));
    for (const c of "ȘșȚț") expect(MEASURED).toContain(c);
    expect(STEP).toBe(0.01);
  });
  it("turns a widths file into metrics with glyphs per style", () => {
    const widths = {
      serif: {
        family: "X",
        roman: { weights: [400], em: 0.6, caps: 0.75, widths: { "0.3": " i", "0.6": "an", "0.75": "AN", "1": "M" } },
        italic: { weights: [400], em: 0.55, caps: 0.7, widths: { "0.25": " ", "0.5": "an" } },
        bold: { weights: [700], em: 0.65, caps: 0.8, widths: { "0.35": " ", "0.65": "an", "0.8": "AN", "1.1": "M" } },
        boldItalic: { weights: [600], em: 0.58, caps: 0.72, widths: { "0.3": " ", "0.58": "an" } },
      },
    };
    const m = fittedMetrics(widths);
    expect(m.serif).toMatchObject({ em: 0.6, caps: 0.75, glyphs: { " ": 0.3, i: 0.3, a: 0.6, n: 0.6, A: 0.75, N: 0.75, M: 1 } });
    expect(m.serif.italic.glyphs).toEqual({ " ": 0.25, a: 0.5, n: 0.5 });
    expect(m.serif.bold.em).toBe(0.65);
    expect(textWidth("an a", { size: 10, font: "serif", metrics: m })).toBeCloseTo((0.6 * 3 + 0.3) * 10, 6);
    expect(textWidth("an a", { size: 10, font: "serif", italic: true, metrics: m })).toBeCloseTo((0.5 * 3 + 0.25) * 10, 6);
    expect(textWidth("MAN", { size: 10, font: "serif", weight: 700, caps: true, metrics: m })).toBeCloseTo((1.1 + 0.8 + 0.8) * 10, 6);
    // a character nobody measured takes the widest the style has, never a narrow default
    expect(m.serif.max).toBe(1);
    expect(textWidth("Ω", { size: 10, font: "serif", metrics: m })).toBeCloseTo(10, 6);
    expect(textWidth("Ω", { size: 10, font: "serif", weight: 700, metrics: m })).toBeCloseTo(11, 6);
    // a bold italic has its own widths, narrower than the upright bold's
    expect(textWidth("an a", { size: 10, font: "serif", italic: true, weight: 600, metrics: m })).toBeCloseTo((0.58 * 3 + 0.3) * 10, 6);
    expect(byWidth({ "0.5": "ab" })).toEqual({ a: 0.5, b: 0.5 });
  });
  it("estimates capitals text by its own widths, and two capitals side by side in mixed case with capsJoin", () => {
    const widths = {
      script: {
        family: "X",
        roman: { weights: [400], em: 0.5, caps: 0.8, widths: { "0.3": " ", "0.5": "ay", "0.9": "AY" }, capsWidths: { "0.7": "AY" }, capsJoin: 0.1 },
        // no capitals of its own: it must not take the roman's
        italic: { weights: [400], em: 0.5, caps: 0.8, widths: { "0.3": " ", "0.5": "ay", "0.9": "AY" }, capsWidths: {}, capsJoin: 0 },
      },
    };
    const m = fittedMetrics(widths);
    expect(m.script.capsGlyphs).toEqual({ A: 0.7, Y: 0.7 });
    expect(isCapsText("AYA")).toBe(true);
    expect(isCapsText("Aya")).toBe(false);
    expect(isCapsText("A.")).toBe(true);
    expect(isCapsText("12.")).toBe(false);
    // mixed case: its own widths, the caps join only where two capitals meet
    expect(textWidth("Aya", { size: 10, font: "script", metrics: m })).toBeCloseTo((0.9 + 0.5 + 0.5) * 10, 6);
    expect(textWidth("AYa", { size: 10, font: "script", metrics: m })).toBeCloseTo((0.9 + 0.9 + 0.5 + 0.1) * 10, 6);
    // capitals text, typed so or set in capitals: the capitals widths, no join added
    expect(textWidth("AYA", { size: 10, font: "script", metrics: m })).toBeCloseTo(0.7 * 3 * 10, 6);
    expect(textWidth("AYA", { size: 10, font: "script", caps: true, metrics: m })).toBeCloseTo(0.7 * 3 * 10, 6);
    expect(textWidth("AYA", { size: 10, font: "script", italic: true, metrics: m })).toBeCloseTo(0.9 * 3 * 10, 6);
    expect(textWidth("AYa", { size: 10, font: "script", italic: true, metrics: m })).toBeCloseTo((0.9 + 0.9 + 0.5) * 10, 6);
  });

  it("counts ink that reaches past the marks or narrow letters at a line's end", () => {
    const widths = {
      serif: {
        family: "X",
        roman: { weights: [400], em: 0.5, caps: 0.7, widths: { "0.2": " .i", "0.5": "St", "0.7": "K" }, left: { "0.3": "J" }, right: { "0.05": ".", "0.4": "K", "0.1": "t" } },
      },
    };
    const m = fittedMetrics(widths);
    // the last character's own overhang
    expect(overhangOf("Siti K", "serif", m)).toBeCloseTo(0.4, 6);
    expect(overhangOf("Siti", "serif", m)).toBe(0);
    // "Siti K.": the K's leg reaches 0.4 - 0.2 past the full stop, more than the stop's own 0.05
    expect(overhangOf("Siti K.", "serif", m)).toBeCloseTo(0.2, 6);
    expect(overhangOf("K..", "serif", m)).toBeCloseTo(0.05, 6);
    // and past a narrow letter as well
    expect(overhangOf("Ki", "serif", m)).toBeCloseTo(0.2, 6);
    // the start likewise: J's ink reaches back past a narrow i before it
    expect(overhangOf("iJ", "serif", m)).toBeCloseTo(0.1, 6);
    expect(textWidth("Siti K.", { size: 10, font: "serif", metrics: m })).toBeCloseTo((0.5 + 0.2 + 0.5 + 0.2 + 0.2 + 0.7 + 0.2 + 0.2) * 10, 6);
  });

  it("subtracts capitals text's own widths from an overhang, as the sum adds them", () => {
    const widths = {
      script: {
        family: "X",
        roman: {
          weights: [400], em: 0.5, caps: 0.7,
          widths: { "0.31": ",", "0.7": "J" }, capsWidths: { "0.25": "," },
          right: { "0.6": "J" },
        },
      },
    };
    const m = fittedMetrics(widths);
    // "J,": the comma is 0.25 em in capitals text, so the J reaches 0.6 - 0.25 past it, not 0.6 - 0.31
    expect(overhangOf("J,", "script", m)).toBeCloseTo(0.35, 6);
    expect(textWidth("J,", { size: 10, font: "script", metrics: m })).toBeCloseTo((0.7 + 0.25 + 0.35) * 10, 6);
    // in mixed case the comma keeps its own width
    expect(overhangOf("Jo,", "script", m)).toBe(0);
  });

  it("reads the text styles an svg prints", () => {
    const svg = '<text x="1" font-family="Poiret One, Futura, sans-serif" font-size="11.4" letter-spacing="1.03" fill="#1">PUTRI &amp; YOGA</text>' +
      '<text font-family="&quot;Josefin Sans&quot;, sans-serif" font-size="3" font-weight="600" font-style="italic" style="font-variant-numeric:lining-nums">A <tspan font-family="Italianno, cursive" font-size="9">&amp;</tspan> B</text>' +
      `<text font-family="Bodoni Moda, serif" font-size="12" style="font-variant-numeric:lining-nums;font-variation-settings:'opsz' 34">AYU</text>`;
    expect(textStyles(svg)).toEqual([
      { family: "Poiret One", weight: 400, italic: false, nums: "", size: 11.4, ls: 1.03, text: "PUTRI & YOGA" },
      { family: "Josefin Sans", weight: 600, italic: true, nums: "lining-nums", size: 3, ls: 0, text: "" },
      { family: "Italianno", weight: 400, italic: false, nums: "", size: 9, ls: 0, text: "&" },
      { family: "Bodoni Moda", weight: 400, italic: false, nums: "lining-nums", opsz: true, size: 12, ls: 0, text: "AYU" },
    ]);
  });
  it("finds a theme's font roles by family", () => {
    expect(familyOf('"Peony Display", Georgia, serif')).toBe("Peony Display");
    expect(rolesByFamily({ display: "A, serif", serif: "B", sans: "C", script: "D", title: "D, cursive" })).toEqual({ A: ["display"], B: ["serif"], C: ["sans"], D: ["script"] });
    expect(rolesByFamily({ display: "A", serif: "B", sans: "C", script: "D", title: "E" }).E).toEqual(["title"]);
  });
});

describe("every theme's measured widths", async () => {
  const { listThemes } = await import("@/themes/registry");
  it("estimate a character they do not list at least as wide as any they do", () => {
    for (const theme of listThemes()) {
      const metrics = theme.tokens.metrics;
      for (const [role, m] of Object.entries(metrics)) {
        for (const [name, st] of [["roman", m], ...["italic", "bold", "boldItalic"].filter((k) => m[k]).map((k) => [k, { ...m, ...m[k] }])]) {
          if (!st.glyphs) continue;
          const widest = Math.max(...Object.values(st.glyphs));
          const style = { italic: name === "italic" || name === "boldItalic", weight: name.startsWith("bold") ? 700 : 400 };
          for (const c of "ΩẞǄ€ặ") {
            for (const caps of [false, true]) {
              const est = textWidth(c, { size: 10, font: role, caps, metrics, ...style });
              expect(est, `${theme.id} ${role} ${name} ${c}`).toBeGreaterThanOrEqual(widest * 10 - 1e-9);
            }
          }
        }
      }
    }
  });
});

describe("lines in more than one style (textRuns)", () => {
  it("splits a text with tspans into its runs, in order", async () => {
    const { textRuns } = await import("./fontWidths.js");
    const svg = '<text x="1" font-family="Cinzel, serif" font-size="8">Putri <tspan font-family="Great Vibes, cursive" font-size="9">&amp;</tspan> Yoga</text><text font-family="Cinzel" font-size="3">alone</text>';
    const r = textRuns(svg);
    expect(r).toHaveLength(1);
    expect(r[0].runs.map((x) => [x.family, x.size, x.text, x.own])).toEqual([["Cinzel", 8, "Putri ", true], ["Great Vibes", 9, "&", false], ["Cinzel", 8, " Yoga", true]]);
  });
});
