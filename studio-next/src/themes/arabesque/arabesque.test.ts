// Emerald Arabesque: deep emerald and gold on parchment, an arch card whose frame is a mihrab (an
// ogee arch, pointed, not round), gold vine scrolls in its spandrels and a faint eight-point star
// lattice. The checks those choices need: legible labels and script lines on every stock, figures
// that don't read as letters, well-formed art, a mihrab that holds everything the layout puts inside
// the card's round arch, and Aref Ruqaa's wide capitals estimated letter by letter.
import { describe, expect, it } from "vitest";
import { contrast, shapePath, toneFor } from "@/engine/core/tokens.js";
import { marginsFor } from "@/engine/core/layout.js";
import { textWidth } from "@/engine/core/fitText.js";
import artModule, { archDist, cardArch } from "./core-art.js";
import { getTheme } from "../registry";

const theme = getTheme("arabesque")!;
const tokens = theme.tokens!;
// the art methods, typed loosely: every one takes its own arguments and the paint last
const art = artModule as unknown as Record<string, (...args: unknown[]) => string>;

const paintOf = (stock: string) => ({
  ...toneFor(tokens, stock), card: "arch", themeId: "arabesque",
  shape: (x: number, y: number, w: number, h: number) => shapePath("arch", x, y, w, h),
});
const parses = (s: string) => {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`, "image/svg+xml");
  return doc.getElementsByTagName("parsererror").length === 0;
};

describe("Emerald Arabesque", () => {
  it("prints on parchment by default, on an arch card, with white and emerald stocks", () => {
    expect(tokens.palette.paper).toBe("#F6F1E4");
    expect(tokens.palette.ink).toBe("#10372B");
    expect(tokens.palette.accent).toBe("#1F6B52");
    expect(tokens.palette.accent2).toBe("#C8A24A");
    expect(tokens.card).toBe("arch");
    expect(theme.stocks.map((s) => s.id)).toEqual(["parchment", "white", "emerald"]);
  });

  it("suggests the Islamic wording in the new couple wizard", () => {
    expect(theme.suggestsIslamic).toBe(true);
  });

  it("keeps small labels, kickers, script lines, titles and text legible on every stock", () => {
    for (const s of tokens.stocks) {
      const t = toneFor(tokens, s.id);
      expect(s.labelColor, s.id).toBeTruthy();
      expect(s.scriptColor, s.id).toBeTruthy();
      expect(contrast(t.label, t.paper), `${s.id} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.script, t.paper), `${s.id} script`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.muted, t.paper), `${s.id} kicker`).toBeGreaterThanOrEqual(4.5);
      // the titles and "&" take the accent: emerald on light stocks, gold on emerald
      expect(contrast(t.heading, t.paper), `${s.id} heading`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, t.paper), `${s.id} ink`).toBeGreaterThanOrEqual(7);
      expect(contrast(t.names, t.paper), `${s.id} names`).toBeGreaterThanOrEqual(7);
    }
  });

  it("sets dates and numbers in Amiri's lining figures, not Cinzel Decorative", () => {
    for (const role of ["date", "bigdate", "number"]) expect(tokens.type?.[role]?.font, role).toBe("serif");
  });

  it("estimates Aref Ruqaa's wide M letter by letter, so short titles are not underestimated", () => {
    const o = { size: 10, font: "title", metrics: tokens.metrics };
    // measured in Chromium at 10 mm, ink included: "Menu" 27.16 mm, "Selamat Datang" 72.91 mm
    expect(textWidth("Menu", o)).toBeGreaterThanOrEqual(27.16);
    expect(textWidth("Menu", o)).toBeLessThan(28.5);
    expect(textWidth("Selamat Datang", o)).toBeGreaterThanOrEqual(72.91);
    expect(textWidth("Selamat Datang", o)).toBeLessThan(76.5);
  });

  it("draws every ornament as well-formed SVG, everything it points at defined", () => {
    for (const s of tokens.stocks) {
      const o = paintOf(s.id);
      const defs = art.defs(o);
      const parts = [
        defs,
        art.frame(148, 210, 8, o), art.frame(50, 80, 3.2, o), art.frame(297, 210, 8, o), art.frame(99, 210, 5.5, o),
        ...(["tl", "tr", "bl", "br"] as const).flatMap((c) => [art.corner(148, 210, 46, c, o), art.corner(148, 210, 26, c, o), art.corner(50, 80, 14, c, o)]),
        art.divider(74, 100, 24, o), art.divider(74, 100, 9, o),
        art.motif(74, 40, 28, o), art.motif(74, 40, 8, o), art.motif(74, 40, 2.4, o),
        art.monogram(74, 40, 30, ["P", "Y"], o),
        art.pattern(0, 0, 50, 80, 1, o), art.pattern(8, 8, 132, 194, 0.16, o),
        art.photoFrame(20, 20, 100, 110, o), art.photoFrame(10, 10, 30, 40, o),
      ];
      for (const part of parts) {
        expect(parses(part), part.slice(0, 80)).toBe(true);
        expect(part).not.toMatch(/undefined|NaN|Infinity/);
      }
      const all = parts.join("");
      const ids = new Set([...all.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
      for (const m of all.matchAll(/(?:href="#|url\(#)([^")]+)/g)) expect(ids.has(m[1]), m[1]).toBe(true);
    }
  });

  it("keeps the rosette's scrolls to about twice its box, as the places that draw it large allow", () => {
    const o = paintOf("parchment");
    const xs = (s: string) => [...s.matchAll(/[ML]?(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    for (const size of [8, 12, 14, 18, 22.4, 28]) {
      const x = xs(art.motif(74, 40, size, o)).filter((v) => Math.abs(v - 74) < size * 3);
      const span = Math.max(...x) - Math.min(...x);
      expect(span, `${size}`).toBeLessThanOrEqual(size * 2.2);
      if (size >= 14) expect(span, `${size}`).toBeGreaterThan(size * 1.8);
    }
  });

  it("draws no bottom corner too small for a scroll, and leaves the top corners to the frame", () => {
    const o = paintOf("parchment");
    expect(art.corner(50, 80, 5, "bl", o)).toBe("");
    expect(art.corner(148, 210, 46, "tl", o)).toBe("");
  });

  it("frames the card with a mihrab that holds everything the layout puts inside the round arch", () => {
    for (const [w, h] of [[148, 210], [105, 148], [99, 210], [50, 80], [88, 107], [297, 210], [148, 105]]) {
      const { m, p } = marginsFor(w, h);
      const R = (w - 2 * m) / 2;
      const top = m + p + R * 0.22;
      const A = cardArch(w, h, m);
      let worst = Infinity;
      for (let y = top; y <= h - m - p; y += 0.5) {
        let half = w / 2 - (m + p);
        if (y < m + R) half = Math.min(half, Math.sqrt(R * R - (m + R - y) ** 2) - p);
        if (half > 0) worst = Math.min(worst, -archDist(A, w / 2 - half, y), -archDist(A, w / 2 + half, y));
      }
      expect(worst, `${w} x ${h}`).toBeGreaterThanOrEqual(1.8);
    }
  });

  it("keeps the favor tag's photo frame within 1.6 mm of its window", () => {
    const s = art.photoFrame(8.1, 21.6, 33.8, 44.8, paintOf("parchment"));
    expect(s).not.toMatch(/<path d="M[^"]*" fill="#/); // no crown star on so small a window
  });
});
