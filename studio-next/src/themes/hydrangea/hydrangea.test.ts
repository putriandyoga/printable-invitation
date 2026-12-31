// Hydrangea Blue: a pale dusty-blue accent on mist paper, a thin script, and art built from
// florets placed with <use>. The checks those choices need: legible labels and script lines on
// every stock, and well-formed art whose florets all point at shapes the sheet's defs carry.
import { describe, expect, it } from "vitest";
import { contrast, shapePath, toneFor } from "@/engine/core/tokens.js";
import artModule from "./core-art.js";
import { getTheme } from "../registry";

const theme = getTheme("hydrangea")!;
const tokens = theme.tokens!;
// the art methods, typed loosely: every one takes its own arguments and the paint last
const art = artModule as unknown as Record<string, (...args: unknown[]) => string>;

const paintOf = (stock: string) => ({
  ...toneFor(tokens, stock), card: "scallop", themeId: "hydrangea",
  shape: (x: number, y: number, w: number, h: number) => shapePath("scallop", x, y, w, h),
});
const parses = (s: string) => {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`, "image/svg+xml");
  return doc.getElementsByTagName("parsererror").length === 0;
};

describe("Hydrangea Blue", () => {
  it("prints on mist by default, with white and midnight blue stocks", () => {
    expect(tokens.palette.paper).toBe("#F5F8FB");
    expect(tokens.palette.accent).toBe("#7E9CC0");
    expect(tokens.card).toBe("scallop");
    expect(theme.stocks.map((s) => s.id)).toEqual(["mist", "white", "midnight"]);
  });

  it("keeps small labels, kickers, script lines, titles and text legible on every stock", () => {
    for (const s of tokens.stocks) {
      const t = toneFor(tokens, s.id);
      expect(s.labelColor, s.id).toBeTruthy();
      expect(s.scriptColor, s.id).toBeTruthy();
      expect(contrast(t.label, t.paper), `${s.id} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.script, t.paper), `${s.id} script`).toBeGreaterThanOrEqual(4.5);
      // kickers and the script titles (type.title.color is muted)
      expect(contrast(t.muted, t.paper), `${s.id} kicker`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, t.paper), `${s.id} ink`).toBeGreaterThanOrEqual(7);
      expect(contrast(t.names, t.paper), `${s.id} names`).toBeGreaterThanOrEqual(7);
    }
    expect(tokens.type?.title?.color).toBe("muted");
  });

  it("draws every ornament as well-formed SVG, its florets all defined in defs", () => {
    for (const s of tokens.stocks) {
      const o = paintOf(s.id);
      const defs = art.defs(o);
      const parts = [
        defs,
        art.frame(148, 210, 8, o),
        ...(["tl", "tr", "bl", "br"] as const).flatMap((c) => [art.corner(148, 210, 46, c, o), art.corner(148, 210, 24, c, o), art.corner(50, 80, 14, c, o), art.corner(50, 80, 8, c, o)]),
        art.divider(74, 100, 24, o),
        art.motif(74, 40, 26, o), art.motif(74, 40, 6, o), art.motif(74, 40, 2.4, o),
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
      for (const m of parts.join("").matchAll(/href="#([^"]+)"/g)) expect(ids.has(m[1]), m[1]).toBe(true);
      expect(parts.join(""), s.id).toContain(o.line);
    }
  });

  it("draws nothing in a corner square too small for a cluster", () => {
    expect(art.corner(50, 80, 4, "bl", paintOf("mist"))).toBe("");
  });

  it("puts a pearl in every scallop of the frame", () => {
    const o = paintOf("mist");
    const frame = art.frame(148, 210, 8, o);
    const scallops = (o.shape(8, 8, 132, 194).match(/A/g) || []).length;
    // one pearl per cusp between two scallops: four fewer than the scallops
    expect((frame.match(/<circle/g) || []).length).toBe(scallops - 4);
  });

  it("scatters small hydrangea heads over leaves on the favor-tag backs, not bare clusters", () => {
    const o = paintOf("mist");
    const defs = art.defs(o);
    const tile = /<pattern id="hydrangea-scatter-mist"[^>]*>([\s\S]*)<\/pattern>/.exec(defs)![1];
    // two domed heads, each a soft body under a dozen florets (a bare cluster of three or four read
    // as grapes), on two leaves each
    expect((tile.match(/<use href="#hydrangea-fl/g) || []).length).toBeGreaterThanOrEqual(24);
    expect((tile.match(/fill-opacity="0.6"/g) || []).length).toBeGreaterThanOrEqual(2);
    expect((tile.match(/<g transform="translate\([^)]*\) rotate/g) || []).length).toBeGreaterThanOrEqual(4);
  });
});
