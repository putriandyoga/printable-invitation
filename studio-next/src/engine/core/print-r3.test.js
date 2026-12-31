// Print and engine checks added with the third round of print fixes: per-style width estimates,
// the greeting's type role, crop marks on the narrow margin sheets, the real (turned) sheet a
// piece prints on, and the shorter neutral wording.
import { describe, expect, it } from "vitest";
import { makeCorePieces } from "./makeCorePieces.js";
import { withCoreTexts } from "./texts.js";
import { emFor, textWidth } from "./fitText.js";
import { TYPE, styleOf, cutMarks, MARK_REACH } from "./layout.js";
import { checkTokens, contrast, toneFor } from "./tokens.js";
import { HOME_MARGIN, sheetPaper, sheetLayout } from "./common.js";
import sunflowerArt, { tokens as sunflowerTokens } from "@/themes/sunflower/core-art.js";
import sunflowerTexts from "@/themes/sunflower/texts.js";
import { sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { optionsWithDefaults, sheetOf } from "@/engine/options.js";
import { listThemes } from "@/themes/registry";

const texts = withCoreTexts(sunflowerTexts);
const theme = { id: "sunflower", name: "Sunflower Romance", texts };
const byKind = (list, k) => list.find((p) => p.kind === k);
function render(piece, project, options = {}, t = theme) {
  const opts = optionsWithDefaults(piece, options);
  const paper = piece.papers.find((p) => p.id === piece.defaultPaper) || piece.papers[0];
  return piece.render({ project, texts: resolveTexts(t.texts, project.lang, project.texts), options: opts, paper, lang: project.lang, theme: t, assetUrl: (f) => `/files/x/${f}` });
}
const sunflower = makeCorePieces("t", sunflowerTokens, sunflowerArt);
const islamic = () => sampleProject({ lang: "id", islamic: true });

describe("width estimates per style (metrics.<font>.italic and .bold)", () => {
  const metrics = { serif: { em: 0.53, glyphs: { M: 1 }, italic: { em: 0.5 }, bold: { em: 0.56, glyphs: { M: 1.1 } } } };
  it("estimates italic and bold (600 and up) text by their own widths", () => {
    expect(emFor("abc", "serif", false, metrics)).toBe(0.53);
    expect(emFor("abc", "serif", false, metrics, { italic: true, weight: 400 })).toBe(0.5);
    expect(emFor("abc", "serif", false, metrics, { weight: 600 })).toBe(0.56);
    expect(emFor("abc", "serif", false, metrics, { weight: 500 })).toBe(0.53);
    // a variant without glyphs keeps the role's own; one with glyphs uses its own
    expect(emFor("Ma", "serif", false, metrics, { italic: true })).toBeCloseTo((1 + 0.5) / 2);
    expect(emFor("Ma", "serif", false, metrics, { weight: 700 })).toBeCloseTo((1.1 + 0.56) / 2);
    expect(textWidth("abcd", { size: 10, font: "serif", metrics, italic: true })).toBeCloseTo(20);
  });
  it("leaves a role without variants as it was", () => {
    const plain = { serif: { em: 0.6 } };
    expect(emFor("abc", "serif", false, plain, { italic: true, weight: 700 })).toBe(0.6);
    expect(emFor("abc", "serif", false, undefined, { italic: true })).toBe(0.49);
  });
  it("checks the variants' glyphs like the role's own", () => {
    const base = { ...sunflowerTokens };
    expect(checkTokens({ ...base, metrics: { serif: { italic: { em: 0.5, glyphs: { M: 0.9 } } } } })).toEqual([]);
    expect(checkTokens({ ...base, metrics: { serif: { bold: { glyphs: { MM: 1 } } } } }).join()).toMatch(/metrics\.serif\.bold\.glyphs keys must be single characters/);
    expect(checkTokens({ ...base, metrics: { serif: { italic: "wide" } } }).join()).toMatch(/metrics\.serif\.italic must be/);
  });
});

describe("the greeting's type role", () => {
  it("is the body set upright and bold by default, with the theme's body underneath", () => {
    expect(TYPE.greeting).toMatchObject({ base: "body", italic: false, weight: 700 });
    const body = styleOf({}, "body");
    const g = styleOf({}, "greeting");
    expect(g).toMatchObject({ font: body.font, size: body.size, color: body.color, lh: body.lh, italic: false, weight: 700 });
    // a theme's body change carries over; its greeting change wins
    const own = styleOf({ type: { body: { font: "display", lh: 1.5 }, greeting: { weight: 600 } } }, "greeting");
    expect(own).toMatchObject({ font: "display", lh: 1.5, italic: false, weight: 600 });
    expect(own.base).toBeUndefined();
  });
  it("lets a theme start a role from another with base, in place of the role's own defaults", () => {
    const tk = { type: { detail: { size: 2.2, color: "muted" }, small: { base: "detail", weight: 600 } } };
    const small = styleOf(tk, "small");
    expect(small).toMatchObject({ ...styleOf(tk, "detail"), weight: 600 });
    expect(small.base).toBeUndefined();
    // a theme's base replaces the built-in one; the role's own settings still win over it
    const g = styleOf({ type: { greeting: { base: "detail", weight: 600 } } }, "greeting");
    expect(g).toMatchObject({ font: TYPE.detail.font, size: TYPE.detail.size, weight: 600 });
    // a loop of bases stops instead of recursing forever
    const loop = { type: { body: { base: "greeting" }, greeting: { base: "body", weight: 500 } } };
    expect(styleOf(loop, "greeting").weight).toBe(500);
    expect(styleOf(loop, "body").base).toBeUndefined();
  });
  it("sets the Islamic opening and closing of the invitation and the brochure", () => {
    const tokens = { ...sunflowerTokens, type: { ...sunflowerTokens.type, greeting: { weight: 600 } } };
    const pieces = makeCorePieces("t", tokens, sunflowerArt);
    const inv = render(byKind(pieces, "invitation"), islamic());
    const lines = [...inv.pages[1].svg.matchAll(/<text [^>]*>[^<]*alaikum[^<]*<\/text>/g)].map((m) => m[0]);
    // the opening and the closing, on each of the sheet's two cards
    expect(lines.length).toBe(4);
    for (const l of lines) {
      expect(l).toMatch(/font-weight="600"/);
      expect(l).not.toMatch(/font-style="italic"/);
    }
    const bro = render(byKind(pieces, "brochure"), islamic());
    const open = bro.pages.map((p) => p.svg).join("").match(/<text [^>]*>Assalamu[^<]*<\/text>/);
    expect(open && open[0]).toMatch(/font-weight="600"/);
  });
});

describe("Ivory's serif estimates", () => {
  const ivory = listThemes().find((t) => t.id === "ivory");
  // widths at 1 mm measured in Chromium with Libre Caslon Text (getComputedTextLength), in the
  // styles Ivory prints (its bold is 600: widths.js measures the weights the pieces print)
  const REAL = [
    ["Putra Bungsu dari Bapak Priyo Gunawan & Ibu Nani Elliawati", { italic: true }, 29.32],
    ["Dua-duanya", { italic: true }, 5.83],
    ["Muhammad Yoga", { italic: true }, 8.03],
    ["Assalamu'alaikum Warahmatullahi Wabarakatuh", { weight: 600 }, 24.29],
    ["Kediaman Keluarga Mempelai Wanita", { weight: 500 }, 18.44],
    ["Penyambutan tamu", { weight: 600 }, 9.71],
    ["Putra Bungsu dari Bapak Priyo Gunawan & Ibu Nani Elliawati", { weight: 600 }, 30.647],
    // digits and the wide h, u, o, b, k: addresses, phone numbers, times, prices
    ["Jl. Kebon Jeruk No. 108, RT 004/009, Kel. 16418", { italic: true }, 21.944],
    ["Jl. Kebon Jeruk No. 108, RT 004/009, Kel. 16418", { weight: 500 }, 22.791],
    ["Jl. Kebon Jeruk No. 108, RT 004/009, Kel. 16418", { weight: 600 }, 23.11],
    ["Telp. 0812-3456-7890", { italic: true }, 10.199],
    ["Telp. 0812-3456-7890", { weight: 600 }, 10.549],
    ["08.00 – 10.00 WIB", { weight: 500 }, 9.042],
    ["2027 · 10 · 08", { italic: true }, 6.253],
    ["Rp 1.250.000", { weight: 500 }, 6.237],
    ["Subuh", { italic: true }, 2.827],
    ["Subuh", { weight: 600 }, 3.22],
    ["Buku Tamu", { weight: 500 }, 5.61],
  ];
  it("never estimates a line narrower than it prints, and keeps long lines within a fifth of it", () => {
    for (const [text, style, real] of REAL) {
      const est = textWidth(text, { size: 1, font: "serif", metrics: ivory.tokens.metrics, ...style });
      expect(est, text).toBeGreaterThanOrEqual(real);
      if (text.length > 24) expect(est, text).toBeLessThan(real * 1.2);
    }
  });
  it("lists every digit and lower-case letter in each style, so no ordinary text falls to a guess", () => {
    const { serif } = ivory.tokens.metrics;
    for (const m of [serif, { ...serif, ...serif.italic }, { ...serif, ...serif.bold }]) {
      for (const c of "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ .,:;-/()&'") expect(typeof m.glyphs[c], c).toBe("number");
      // a character not listed is estimated as a wide lower-case letter
      expect(m.em).toBeGreaterThanOrEqual(Math.max(...[..."abcdefghijklnopqrstuvxyz"].map((c) => m.glyphs[c])));
    }
  });
  it("estimates the italic narrower than the bold, so the banner's parents lines grow", () => {
    const line = REAL[0][0];
    const at = (style) => textWidth(line, { size: 1, font: "serif", metrics: ivory.tokens.metrics, ...style });
    expect(at({ italic: true })).toBeLessThan(at({ weight: 700 }));
    const banner = byKind(ivory.pieces, "welcome-banner");
    const out = render(banner, sampleProject({ lang: "id" }), {}, ivory);
    const parents = out.layout.boxes.filter((b) => /^(Putri|Putra) .* dari Bapak/.test(b.text));
    expect(parents.length).toBe(2);
    // they printed at 3.1 mm under the bold's estimate; the real width allows about 3.4
    for (const b of parents) {
      expect(b.size).toBeGreaterThan(3.1);
      expect(b.est).toBeLessThanOrEqual(b.w);
    }
  });
  it("sets the greeting a step lighter than bold", () => {
    expect(ivory.tokens.type.greeting.weight).toBe(600);
    const inv = byKind(ivory.pieces, "invitation");
    const out = render(inv, islamic(), {}, ivory);
    expect(out.pages[1].svg).toMatch(/font-weight="600"[^>]*>Assalamu/);
  });
});

describe("crop marks on a margin sheet with little room at the sides", () => {
  it("still marks the top and bottom cuts of the menu's turned sheet", () => {
    const menu = render(byKind(sunflower, "menu"), sampleProject({ lang: "id" }), { homeMargin: true });
    const d = /<g class="cut-marks"><path d="([^"]*)"/.exec(menu.pages[0].svg)[1];
    // horizontal marks: "M<x> <y>H<x>"
    const hs = [...d.matchAll(/M([\d.]+) ([\d.]+)H([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
    expect(hs.length).toBe(4);
    for (const [x0, , x1] of hs) {
      expect(Math.min(x0, x1)).toBeGreaterThanOrEqual(MARK_REACH);
      expect(Math.max(x0, x1)).toBeLessThanOrEqual(210 - MARK_REACH);
      expect(Math.abs(x1 - x0)).toBeGreaterThanOrEqual(1.5);
    }
  });
  it("keeps full marks inside the margin where there is room for them", () => {
    // 2 x 2 cards of 100 x 140 on a 297 x 210 sheet with a 5 mm margin: room on every side
    const d = cutMarks(297, 210, 100, 100, 2, 2, HOME_MARGIN);
    for (const n of d.matchAll(/[MVH]([\d.]+)/g)) expect(Number(n[1])).toBeGreaterThanOrEqual(HOME_MARGIN);
  });
  it("keeps marks out of a sheet without a margin as before", () => {
    expect(cutMarks(297, 210, 99, 210, 3, 1)).toBe(cutMarks(297, 210, 99, 210, 3, 1, 0));
    expect(cutMarks(297, 210, 99, 210, 3, 1)).not.toMatch(/H/);
  });
});

describe("the sheet a piece really prints on", () => {
  it("names a turned sheet by its own orientation", () => {
    const a4l = { id: "a4-landscape", w: 297, h: 210 };
    expect(sheetPaper(a4l, sheetLayout({ PW: 297, PH: 210, cw: 99, ch: 210, cols: 3, rows: 1 }))).toBe(a4l);
    expect(sheetPaper(a4l, sheetLayout({ PW: 297, PH: 210, cw: 99, ch: 210, cols: 3, rows: 1, margin: HOME_MARGIN })))
      .toEqual({ id: "a4-portrait", name: "A4 portrait", w: 210, h: 297, turned: true });
    expect(sheetPaper({ id: "a4", w: 210, h: 297 }, { turned: true, PW: 297, PH: 210 }))
      .toEqual({ id: "a4-landscape", name: "A4 landscape", w: 297, h: 210, turned: true });
    expect(sheetPaper({ id: "f4-landscape", w: 330, h: 215 }, { turned: true, PW: 215, PH: 330 }).name).toBe("F4 portrait");
  });
  it("is the turned sheet for every core piece whose margin sheet turns, and the paper otherwise", () => {
    for (const t of listThemes()) {
      for (const piece of t.pieces) {
        for (const paper of piece.papers) {
          const off = sheetOf(piece, paper, optionsWithDefaults(piece, {}));
          expect(off, `${t.id} ${piece.id}`).toBe(paper);
          if (!piece.options.some((o) => o.key === "homeMargin")) continue;
          const opts = optionsWithDefaults(piece, { homeMargin: true });
          const sheet = sheetOf(piece, paper, opts);
          const project = sampleProject({ lang: "id" });
          const out = piece.render({ project, texts: resolveTexts(t.texts, "id", {}), options: opts, paper, lang: "id", theme: t, assetUrl: (f) => f });
          // the name follows the page the render really makes
          expect([sheet.w, sheet.h], `${t.id} ${piece.id} ${paper.id}`).toEqual([out.pages[0].w, out.pages[0].h]);
          expect(!!sheet.turned, `${t.id} ${piece.id}`).toBe(out.pages[0].w !== paper.w);
        }
      }
    }
  });
});

describe("neutral wording", () => {
  it("does not open twice when Islamic wording is off", () => {
    const t = resolveTexts(texts, "id", {});
    expect(t["core.openingPlain"]).toBe("Dengan penuh sukacita,");
    expect(t["core.messagePlain"]).not.toMatch(/Tanpa mengurangi rasa hormat/);
    expect(t["core.messagePlain"]).toMatch(/^Kami bermaksud mengundang Bapak\/Ibu\/Saudara\/i/);
  });
});

describe("script and title colours on every theme's stocks", () => {
  it("keeps small script lines at 4.5:1 and large titles at 3:1 against the paper", () => {
    for (const t of listThemes()) {
      if (!t.tokens) continue;
      for (const s of t.tokens.stocks) {
        const o = toneFor(t.tokens, s.id);
        expect(contrast(o.script, o.paper), `${t.id} ${s.id} script`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(o.heading, o.paper), `${t.id} ${s.id} heading`).toBeGreaterThanOrEqual(3);
        expect(contrast(o.label, o.paper), `${t.id} ${s.id} label`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("Sunflower's ampersand", () => {
  it("takes the deeper honey on the white card and keeps its bright honey on mahogany", () => {
    const pieces = makeCorePieces("sf", sunflowerTokens, sunflowerArt);
    const amp = (stock) => {
      const svg = render(byKind(pieces, "save-the-date"), sampleProject({ lang: "id" }), { stock }).pages.map((p) => p.svg).join("");
      return [...svg.matchAll(/<tspan [^>]*fill="(#[0-9A-Fa-f]+)"[^>]*>&amp;<\/tspan>/g)].map((m) => m[1]);
    };
    expect(new Set(amp("ivory"))).toEqual(new Set(["#946A1C"]));
    expect(new Set(amp("mahogany"))).toEqual(new Set([toneFor(sunflowerTokens, "mahogany").accent]));
  });
});

describe("the favor tag's thank-you line", () => {
  it("wraps onto its second line at full size rather than shrinking on one", () => {
    for (const t of listThemes()) {
      const tags = t.pieces.find((p) => p.kind === "favor-tags");
      if (!tags) continue;
      for (const lang of ["id", "en"]) {
        const out = render(tags, sampleProject({ lang }), {}, t);
        if (!out.layout) continue;
        const sub = out.layout.boxes.filter((b) => /celebrating|kehadiran/.test(b.text));
        // the line is 3 mm; on one line it may give up at most 5 % before it wraps
        for (const b of sub) expect(b.size, `${t.id} ${lang}`).toBeGreaterThanOrEqual(2.85);
      }
    }
  });
});

describe("the save the date's address", () => {
  it("wraps a long address onto a third line rather than printing it under 7 pt", () => {
    const project = sampleProject({ lang: "id", longNames: true, islamic: true, bismillah: true });
    // a full address, kelurahan to postcode, as couples give it
    project.events = project.events.map((e) => ({ ...e, address: `${e.address}, Kelurahan Sukmajaya, Kecamatan Sukmajaya, Kota Depok, Jawa Barat 16412` }));
    for (const t of listThemes()) {
      const std = t.pieces.find((p) => p.kind === "save-the-date");
      if (!std || std.themeOwned) continue;
      const out = render(std, project, {}, t);
      if (!out.layout) continue;
      const addr = out.layout.boxes.filter((b) => /Jl\./.test(b.text));
      for (const b of addr) expect(b.size, t.id).toBeGreaterThanOrEqual(2.47);
      expect(out.warnings.filter((w) => /Jl\./.test(w)), t.id).toEqual([]);
    }
  });
});
