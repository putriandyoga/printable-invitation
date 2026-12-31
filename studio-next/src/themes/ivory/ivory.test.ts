// Ivory Script: a mid-taupe accent on near-white paper, and art made only of hairlines. The checks
// those choices need: legible labels and script lines on every stock, and well-formed, theme-coloured art.
import { describe, expect, it } from "vitest";
import { contrast, shapePath, toneFor } from "@/engine/core/tokens.js";
import artModule from "./core-art.js";
import { getTheme } from "../registry";

const theme = getTheme("ivory")!;
const tokens = theme.tokens!;
// the art methods, typed loosely: every one takes its own arguments and the paint last
const art = artModule as unknown as Record<string, (...args: unknown[]) => string>;

const paintOf = (stock: string) => ({
  ...toneFor(tokens, stock), card: "rect", themeId: "ivory",
  shape: (x: number, y: number, w: number, h: number) => shapePath("rect", x, y, w, h),
});
const parses = (s: string) => {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`, "image/svg+xml");
  return doc.getElementsByTagName("parsererror").length === 0;
};

describe("Ivory Script", () => {
  it("prints on ivory by default, with ecru and onyx stocks", () => {
    expect(tokens.palette.paper).toBe("#FFFDF8");
    expect(theme.stocks.map((s) => s.id)).toEqual(["ivory", "ecru", "onyx"]);
  });

  it("keeps small labels, kickers, script lines and text legible on every stock", () => {
    for (const s of tokens.stocks) {
      const t = toneFor(tokens, s.id);
      expect(s.labelColor, s.id).toBeTruthy();
      expect(contrast(t.label, t.paper), `${s.id} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.script, t.paper), `${s.id} script`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.muted, t.paper), `${s.id} kicker`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, t.paper), `${s.id} ink`).toBeGreaterThanOrEqual(7);
      expect(contrast(t.names, t.paper), `${s.id} names`).toBeGreaterThanOrEqual(7);
      // the large titles and the "&" stay on the accent, which must still read at 3:1
      expect(contrast(t.heading, t.paper), `${s.id} heading`).toBeGreaterThanOrEqual(3);
      expect(t.heading, `${s.id} heading`).toBe(t.accent);
    }
  });

  it("draws every ornament as well-formed SVG in the stock's own colours", () => {
    for (const s of tokens.stocks) {
      const o = paintOf(s.id);
      const parts = [
        art.defs(o),
        art.frame(148, 210, 8, o),
        ...(["tl", "tr", "bl", "br"] as const).map((c) => art.corner(148, 210, 30, c, { ...o, framed: false })),
        art.divider(74, 100, 24, o),
        art.motif(74, 40, 24, o), art.motif(74, 40, 6, o), art.motif(74, 40, 2.4, o),
        art.monogram(74, 40, 30, ["P", "Y"], o),
        art.pattern(0, 0, 50, 80, 1, o),
        art.photoFrame(20, 20, 100, 110, o),
      ];
      for (const part of parts) {
        expect(part, s.id).toBeTruthy();
        expect(parses(part), part.slice(0, 80)).toBe(true);
        expect(part).not.toMatch(/undefined|NaN/);
      }
      const all = parts.join("");
      expect(all, s.id).toContain(o.accent);
      // no colour that the stock does not define
      const colours = new Set(all.match(/#[0-9A-Fa-f]{6}\b/g));
      const allowed = new Set([o.paper, o.ink, o.names, o.accent, o.line, o.label, o.muted, o.accent2]);
      for (const c of colours) expect(allowed.has(c), `${s.id} ${c}`).toBe(true);
    }
  });

  it("draws the corner ornament in the frame, the same in all four corners", () => {
    const o = paintOf("ivory");
    const frame = art.frame(148, 210, 8, o);
    // four diamonds (the scoop ornament) and four second scoops, besides the two rules
    expect(frame.match(/<path d="M[\d.]+ [\d.]+L[^"]*Z" fill=/g)).toHaveLength(4);
    expect(frame.match(/<path d="M[\d.]+ [\d.]+A[^"]*" fill="none"/g)).toHaveLength(4);
    // over the frame the corner adds nothing: its rule ends would print darker on the frame's lines
    for (const c of ["tl", "tr", "bl", "br"]) expect(art.corner(148, 210, 30, c, o)).toBe("");
    // a face without its frame still gets the whole corner: the rules' ends, the scoop and the diamond
    const alone = art.corner(148, 210, 30, "tl", { ...o, framed: false });
    expect(alone.match(/<path /g)!.length).toBe(4);
  });

  it("keeps the corner ornament inside its square and draws none in a square too small for it", () => {
    const o = { ...paintOf("ivory"), framed: false };
    const nums = (s: string) => (s.match(/-?\d+(\.\d+)?/g) || []).map(Number);
    for (const size of [14, 18, 22, 30, 46]) {
      const s = art.corner(148, 210, size, "tl", o);
      for (const n of nums(s.replace(/(stroke-width|fill|stroke)="[^"]+"/g, ""))) expect(n).toBeLessThanOrEqual(size);
    }
    expect(art.corner(50, 80, 4, "bl", o)).toBe("");
  });
});
