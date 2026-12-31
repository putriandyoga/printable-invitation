// Kawung Heritage: sogan browns and soft gold, with the parang strip and the gunungan drawn as
// original paths. The checks: legible colours, well-formed art, and the two motifs' print shapes.
import { describe, expect, it } from "vitest";
import { contrast, shapePath, toneFor } from "@/engine/core/tokens.js";
import artModule from "./core-art.js";
import { getTheme } from "../registry";

const theme = getTheme("kawung")!;
const tokens = theme.tokens!;
const art = artModule as unknown as Record<string, (...args: unknown[]) => string>;
const paintOf = (stock: string) => ({
  ...toneFor(tokens, stock), card: tokens.card, themeId: "kawung",
  shape: (x: number, y: number, w: number, h: number) => shapePath(tokens.card, x, y, w, h),
});
const parses = (s: string) => new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`, "image/svg+xml").getElementsByTagName("parsererror").length === 0;

describe("Kawung Heritage", () => {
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
        art.defs(o), art.frame(148, 210, 8, o), art.frame(50, 80, 3.2, o),
        ...["tl", "tr", "bl", "br"].map((c) => art.corner(148, 210, 30, c, o)),
        art.divider(74, 100, 24, o), art.motif(74, 40, 24, o), art.motif(74, 40, 6, o),
        art.monogram(74, 40, 30, ["P", "Y"], o), art.pattern(0, 0, 50, 80, 1, o), art.photoFrame(20, 20, 100, 110, o),
      ];
      for (const part of parts) {
        expect(part, s.id).toBeTruthy();
        expect(parses(part), part.slice(0, 80)).toBe(true);
        expect(part).not.toMatch(/undefined|NaN/);
      }
    }
  });

  it("sets the frame's parang strip in few broad blades, each split by a paper line, a diamond in every gap", () => {
    const o = paintOf("cream");
    const frame = art.frame(148, 210, 8, o);
    // the blades: one filled path of S-shapes per strip, top and bottom
    const blades = [...frame.matchAll(/<path d="([^"]+)" fill="#8A5A2B"\/>/g)].map((m) => (m[1].match(/M/g) || []).length).filter((n) => n > 3);
    expect(blades.length).toBe(2);
    // 53 mm of strip on an A5 card: 17 blades about 3 mm apart (it was 23 thin ones 2.3 mm apart,
    // which read as rope hatching)
    for (const n of blades) {
      expect(n).toBeGreaterThanOrEqual(12);
      expect(n).toBeLessThanOrEqual(19);
    }
    const slits = [...frame.matchAll(/<path d="([^"]+)" fill="none" stroke="#F4EBDD"/g)].map((m) => (m[1].match(/M/g) || []).length);
    expect(slits).toEqual(blades);
  });

  it("draws the gunungan with a wide stepped base, not a leaf", () => {
    const o = paintOf("cream");
    const g = art.motif(74, 40, 30, o);
    const outline = /<path d="([^"]+)" fill="#F4EBDD" stroke="#8A5A2B"/.exec(g)![1];
    // straight steps at the foot (L segments), and a base about three quarters of the height wide
    expect((outline.match(/L/g) || []).length).toBeGreaterThanOrEqual(6);
    const pts = [...outline.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const bottom = Math.max(...pts.map((p) => p[1]));
    const base = pts.filter((p) => Math.abs(p[1] - bottom) < 0.01).map((p) => p[0]);
    expect(Math.max(...base) - Math.min(...base)).toBeGreaterThanOrEqual(30 * 0.7);
  });
});
