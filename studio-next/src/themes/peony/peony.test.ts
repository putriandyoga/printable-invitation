// Blush Peony: rose-gold and blush blooms on a scalloped card. The checks: legible colours,
// well-formed art, and blooms drawn as peonies (many crinkled petals), not camellias.
import { describe, expect, it } from "vitest";
import { contrast, shapePath, toneFor } from "@/engine/core/tokens.js";
import artModule from "./core-art.js";
import { getTheme } from "../registry";

const theme = getTheme("peony")!;
const tokens = theme.tokens!;
const art = artModule as unknown as Record<string, (...args: unknown[]) => string>;
const paintOf = (stock: string) => ({
  ...toneFor(tokens, stock), card: tokens.card, themeId: "peony",
  shape: (x: number, y: number, w: number, h: number) => shapePath(tokens.card, x, y, w, h),
});
const parses = (s: string) => new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`, "image/svg+xml").getElementsByTagName("parsererror").length === 0;

describe("Blush Peony", () => {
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
        art.defs(o), art.frame(148, 210, 8, o),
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

  it("fills a large bloom's cup with crumpled petals and crinkles its rims", () => {
    const o = paintOf("blush");
    const corner = art.corner(148, 210, 40, "tl", o);
    // translucent petals (the opaque silhouettes behind them have no stroke)
    const petals = [...corner.matchAll(/<path d="([^"]+)" fill="#[0-9A-F]{6}" fill-opacity="[\d.]+" stroke=/gi)];
    expect(petals.length).toBeGreaterThan(80);
    // a crinkled rim has many short segments: the outer petals carry 12 or more curves each
    const curves = petals.map((m) => (m[1].match(/C/g) || []).length);
    expect(Math.max(...curves)).toBeGreaterThanOrEqual(16);
  });

  it("gives small blooms half the rim crinkles, which would print as noise under 3 mm", () => {
    const o = paintOf("blush");
    const most = (svg: string) => Math.max(...[...svg.matchAll(/<path d="([^"]+)" fill="#[0-9A-F]{6}" fill-opacity="[\d.]+" stroke=/gi)].map((m) => (m[1].match(/C/g) || []).length));
    // a 6 mm motif's bloom is under 3 mm in radius, a 24 mm one's well over
    expect(most(art.motif(25, 25, 6, o))).toBeLessThan(most(art.motif(25, 25, 24, o)) * 0.8);
  });
});
