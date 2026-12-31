import { describe, expect, it } from "vitest";
import { MEASURED, STEP, byWidth, familyOf, fittedMetrics, rolesByFamily, styleClass, textStyles } from "./fontWidths.js";
import { textWidth } from "./fitText.js";

describe("measured width tables (fontWidths.js)", () => {
  it("tells bold italic, bold, italic and roman apart as the estimates do", () => {
    expect(styleClass(false, 400)).toBe("roman");
    expect(styleClass(false, 500)).toBe("roman");
    expect(styleClass(true, 400)).toBe("italic");
    expect(styleClass(true, 600)).toBe("boldItalic");
    expect(styleClass(false, 600)).toBe("bold");
    expect(styleClass(false, 700)).toBe("bold");
  });
  it("measures printable ASCII and the common accents", () => {
    for (const c of "Aaz09 .,&'-éñ—") expect(MEASURED).toContain(c);
    expect(STEP).toBe(0.01);
  });
  it("turns a widths file into metrics with glyphs per style", () => {
    const widths = {
      serif: {
        family: "X",
        roman: { weights: [400], em: 0.6, caps: 0.75, widths: { "0.3": " i", "0.6": "an", "0.75": "AN", "1": "M" } },
        italic: { weights: [400], em: 0.55, caps: 0.7, widths: { "0.25": " ", "0.5": "an" } },
        bold: { weights: [700], em: 0.65, caps: 0.8, widths: { "0.35": " ", "0.65": "an", "1.1": "M" } },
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
    // a bold italic has its own widths, narrower than the upright bold's
    expect(textWidth("an a", { size: 10, font: "serif", italic: true, weight: 600, metrics: m })).toBeCloseTo((0.58 * 3 + 0.3) * 10, 6);
    expect(byWidth({ "0.5": "ab" })).toEqual({ a: 0.5, b: 0.5 });
  });
  it("reads the text styles an svg prints", () => {
    const svg = '<text x="1" font-family="Poiret One, Futura, sans-serif" font-size="11.4" letter-spacing="1.03" fill="#1">PUTRI &amp; YOGA</text>' +
      '<text font-family="&quot;Josefin Sans&quot;, sans-serif" font-size="3" font-weight="600" font-style="italic" style="font-variant-numeric:lining-nums">A <tspan font-family="Italianno, cursive" font-size="9">&amp;</tspan> B</text>';
    expect(textStyles(svg)).toEqual([
      { family: "Poiret One", weight: 400, italic: false, nums: "", size: 11.4, ls: 1.03, text: "PUTRI & YOGA" },
      { family: "Josefin Sans", weight: 600, italic: true, nums: "lining-nums", size: 3, ls: 0, text: "" },
      { family: "Italianno", weight: 400, italic: false, nums: "", size: 9, ls: 0, text: "&" },
    ]);
  });
  it("finds a theme's font roles by family", () => {
    expect(familyOf('"Peony Display", Georgia, serif')).toBe("Peony Display");
    expect(rolesByFamily({ display: "A, serif", serif: "B", sans: "C", script: "D", title: "D, cursive" })).toEqual({ A: ["display"], B: ["serif"], C: ["sans"], D: ["script"] });
    expect(rolesByFamily({ display: "A", serif: "B", sans: "C", script: "D", title: "E" }).E).toEqual(["title"]);
  });
});
