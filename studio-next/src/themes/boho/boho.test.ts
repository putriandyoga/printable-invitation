// Terracotta Boho: its accent is too pale for small capitals, and Sacramento's swashed capitals
// need estimating letter by letter. The checks those two choices need.
import { describe, expect, it } from "vitest";
import { fontOf, luminance, shapePath, toneFor } from "@/engine/core/tokens.js";
import artModule from "./core-art.js";
import { styleOf } from "@/engine/core/layout.js";
import { textWidth } from "@/engine/core/fitText.js";
import { getTheme } from "../registry";

const theme = getTheme("boho")!;
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("Terracotta Boho", () => {
  it("prints on sand by default, with white and terracotta stocks", () => {
    expect(theme.tokens!.palette.paper).toBe("#F3E6D8");
    expect(theme.stocks.map((s) => s.id)).toEqual(["sand", "white", "terracotta"]);
  });

  it("keeps small labels, kickers and text legible on every stock", () => {
    for (const s of theme.tokens!.stocks) {
      const t = toneFor(theme.tokens, s.id);
      expect(s.labelColor, s.id).toBeTruthy();
      expect(contrast(t.label, t.paper), `${s.id} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.muted, t.paper), `${s.id} kicker`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, t.paper), `${s.id} ink`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.names, t.paper), `${s.id} names`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("estimates Sacramento's swashed titles and its short lines letter by letter", () => {
    const tokens = theme.tokens!;
    const title = styleOf(tokens, "title");
    // the title font role, which defaults to the script (fonts.title is left out)
    expect(title.font).toBe("title");
    expect(fontOf(tokens, title.font)).toBe(tokens.fonts.script);
    const at = (text: string, font: string) => textWidth(text, { size: 1, font, metrics: tokens.metrics });
    // Chromium's widths at 1 mm: "Menu" is wide for four letters (the swash of the M), the
    // tag's line narrow for its length; each is estimated no narrower, and within 10 %
    for (const [text, real] of [["Menu", 2.379], ["Dengan penuh cinta,", 6.729]] as const) {
      for (const font of [title.font, "script"]) {
        expect(at(text, font), text).toBeGreaterThanOrEqual(real);
        expect(at(text, font), text).toBeLessThan(real * 1.1);
      }
    }
  });

  it("draws every ornament as well-formed SVG, everything it points at defined", () => {
    const art = artModule as unknown as Record<string, (...args: unknown[]) => string>;
    for (const s of theme.tokens!.stocks) {
      const o = { ...toneFor(theme.tokens, s.id), card: "arch", themeId: "boho", shape: (x: number, y: number, w: number, h: number) => shapePath("arch", x, y, w, h) };
      const parts = [
        art.defs(o), art.frame(148, 210, 8, o), art.frame(297, 210, 8, o),
        ...["tl", "tr", "bl", "br"].flatMap((c) => [art.corner(148, 210, 40, c, o), art.corner(105, 148, 18, c, o)]),
        art.divider(74, 100, 24, o), art.motif(74, 40, 24, o), art.monogram(74, 40, 30, ["P", "Y"], o),
        art.pattern(0, 0, 50, 80, 1, o), art.photoFrame(20, 20, 100, 110, o),
      ];
      const all = parts.join("");
      const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${all}</svg>`, "image/svg+xml");
      expect(doc.getElementsByTagName("parsererror").length, s.id).toBe(0);
      expect(all).not.toMatch(/undefined|NaN/);
      const ids = new Set([...all.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
      for (const m of all.matchAll(/(?:href="#|url\(#)([^")]+)/g)) expect(ids.has(m[1]), m[1]).toBe(true);
    }
  });
});
