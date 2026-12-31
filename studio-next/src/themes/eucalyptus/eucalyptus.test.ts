// Eucalyptus Sage: pale sage art with a darker label colour, sprigs of eucalyptus and olive in the
// corners. The checks: legible colours, well-formed art, and olives that stay inside the frame.
import { describe, expect, it } from "vitest";
import { contrast, shapePath, toneFor } from "@/engine/core/tokens.js";
import { marginsFor } from "@/engine/core/layout.js";
import artModule from "./core-art.js";
import { getTheme } from "../registry";

const theme = getTheme("eucalyptus")!;
const tokens = theme.tokens!;
const art = artModule as unknown as Record<string, (...args: unknown[]) => string>;
const paintOf = (stock: string) => ({
  ...toneFor(tokens, stock), card: tokens.card, themeId: "eucalyptus",
  shape: (x: number, y: number, w: number, h: number) => shapePath(tokens.card, x, y, w, h),
});
const parses = (s: string) => new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`, "image/svg+xml").getElementsByTagName("parsererror").length === 0;

describe("Eucalyptus Sage", () => {
  it("keeps labels, script lines and text legible on every stock", () => {
    for (const s of tokens.stocks) {
      const t = toneFor(tokens, s.id);
      expect(contrast(t.label, t.paper), `${s.id} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.script, t.paper), `${s.id} script`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, t.paper), `${s.id} ink`).toBeGreaterThanOrEqual(7);
    }
  });

  it("draws every ornament as well-formed SVG", () => {
    for (const s of tokens.stocks) {
      const o = paintOf(s.id);
      const parts = [
        art.defs(o), art.frame(148, 210, 8, o), art.frame(297, 210, 8, o),
        ...["tl", "tr", "bl", "br"].map((c) => art.corner(148, 210, 40, c, o)),
        art.divider(74, 100, 24, o), art.motif(74, 40, 24, o), art.monogram(74, 40, 30, ["P", "Y"], o),
        art.pattern(0, 0, 50, 80, 1, o), art.photoFrame(20, 20, 100, 110, o),
      ];
      for (const part of parts) {
        expect(parses(part), part.slice(0, 80)).toBe(true);
        expect(part).not.toMatch(/undefined|NaN/);
      }
    }
  });

  it("hangs every olive of a bottom corner inside the frame, on every card size", () => {
    const o = paintOf("ivory");
    for (const [w, h] of [[148, 210], [105, 148], [99, 210], [297, 210], [210, 297], [50, 80], [148, 105], [760, 1010]]) {
      const { m } = marginsFor(w, h);
      for (let size = 10; size <= 60; size += 2) {
        for (const which of ["bl", "br"]) {
          for (const e of art.corner(w, h, size, which, o).matchAll(/<ellipse cx="([\d.-]+)" cy="([\d.-]+)" rx="([\d.]+)"/g)) {
            const [cx, cy, rx] = [Number(e[1]), Number(e[2]), Number(e[3])];
            const out = Math.max(m - (cx - rx), cx + rx - (w - m), cy + rx - (h - m));
            expect(out, `${w}x${h} ${size} ${which}`).toBeLessThan(-0.2);
          }
        }
      }
    }
  });
});
