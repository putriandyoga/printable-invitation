// Tropical Bali: a deep green accent with a pale gold on light paper, a ticket card with notched
// corners, and art whose frangipanis are placed with <use>. The checks those choices need: legible
// labels and script lines on every stock, figures that don't read as letters, well-formed art whose
// flowers all point at shapes the sheet's defs carry, and a frame that follows the notches.
import { describe, expect, it } from "vitest";
import { contrast, shapePath, toneFor } from "@/engine/core/tokens.js";
import artModule from "./core-art.js";
import { getTheme } from "../registry";

const theme = getTheme("tropical")!;
const tokens = theme.tokens!;
// the art methods, typed loosely: every one takes its own arguments and the paint last
const art = artModule as unknown as Record<string, (...args: unknown[]) => string>;

const paintOf = (stock: string) => ({
  ...toneFor(tokens, stock), card: "ticket", themeId: "tropical",
  shape: (x: number, y: number, w: number, h: number) => shapePath("ticket", x, y, w, h),
});
const parses = (s: string) => {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`, "image/svg+xml");
  return doc.getElementsByTagName("parsererror").length === 0;
};

describe("Tropical Bali", () => {
  it("prints on cream by default, on a ticket card, with white and jungle green stocks", () => {
    expect(tokens.palette.paper).toBe("#F7F4EC");
    expect(tokens.palette.ink).toBe("#1F3B2C");
    expect(tokens.palette.accent).toBe("#2F6B4F");
    expect(tokens.palette.accent2).toBe("#E8C77A");
    expect(tokens.card).toBe("ticket");
    expect(theme.stocks.map((s) => s.id)).toEqual(["cream", "white", "jungle"]);
  });

  it("keeps small labels, kickers, script lines, titles and text legible on every stock", () => {
    for (const s of tokens.stocks) {
      const t = toneFor(tokens, s.id);
      expect(s.labelColor, s.id).toBeTruthy();
      expect(s.scriptColor, s.id).toBeTruthy();
      expect(contrast(t.label, t.paper), `${s.id} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.script, t.paper), `${s.id} script`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.muted, t.paper), `${s.id} kicker`).toBeGreaterThanOrEqual(4.5);
      // the titles and "&" take the accent: green on light stocks, gold on jungle
      expect(contrast(t.heading, t.paper), `${s.id} heading`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, t.paper), `${s.id} ink`).toBeGreaterThanOrEqual(7);
      expect(contrast(t.names, t.paper), `${s.id} names`).toBeGreaterThanOrEqual(7);
    }
  });

  it("sets dates and numbers in Cormorant's lining figures, not Marcellus", () => {
    for (const role of ["date", "bigdate", "number"]) expect(tokens.type?.[role]?.font, role).toBe("serif");
  });

  it("draws every ornament as well-formed SVG, its flowers all defined in defs", () => {
    for (const s of tokens.stocks) {
      const o = paintOf(s.id);
      const defs = art.defs(o);
      const parts = [
        defs,
        art.frame(148, 210, 8, o), art.frame(50, 80, 3.2, o),
        ...(["tl", "tr", "bl", "br"] as const).flatMap((c) => [art.corner(148, 210, 46, c, o), art.corner(148, 210, 26, c, o), art.corner(50, 80, 14, c, o), art.corner(50, 80, 8, c, o)]),
        art.divider(74, 100, 24, o), art.divider(74, 100, 9, o),
        art.motif(74, 40, 28, o), art.motif(74, 40, 6, o), art.motif(74, 40, 2.4, o),
        art.monogram(74, 40, 30, ["P", "Y"], o),
        art.pattern(0, 0, 50, 80, 1, o),
        art.photoFrame(20, 20, 100, 110, o), art.photoFrame(10, 10, 30, 40, o),
      ];
      for (const part of parts) {
        expect(part, s.id).toBeTruthy();
        expect(parses(part), part.slice(0, 80)).toBe(true);
        expect(part).not.toMatch(/undefined|NaN|Infinity/);
      }
      const ids = new Set([...defs.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
      for (const m of parts.join("").matchAll(/(?:href="#|url\(#)([^")]+)/g)) expect(ids.has(m[1]), m[1]).toBe(true);
    }
  });

  it("draws nothing in a corner square too small for a spray", () => {
    expect(art.corner(50, 80, 5, "bl", paintOf("cream"))).toBe("");
  });

  it("follows the card's notches: the ticket outline, and a frangipani in each notch", () => {
    const o = paintOf("cream");
    const frame = art.frame(148, 210, 8, o);
    expect(frame).toContain(o.shape(8, 8, 132, 194));
    expect((frame.match(/<use href="#tropical-fr-cream/g) || []).length).toBe(4);
  });

  it("draws the favor-tag backs' print stronger on the jungle stock, and keeps text textures faint", () => {
    const jungle = paintOf("jungle");
    const cream = paintOf("cream");
    // at half strength the cream flowers and the leaves mixed into the dark green read grey
    expect(art.pattern(0, 0, 50, 80, 1, jungle)).toMatch(/^<g opacity="0.78"/);
    expect(art.pattern(0, 0, 50, 80, 1, cream)).toMatch(/^<g opacity="0.5"/);
    expect(art.pattern(8, 8, 132, 194, 0.16, jungle)).toMatch(/^<g opacity="0.08"/);
  });
});
