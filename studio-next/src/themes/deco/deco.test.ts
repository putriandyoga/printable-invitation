// Midnight Deco is the first theme whose default paper is dark: the checks a navy card needs.
import { describe, expect, it } from "vitest";
import { sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { optionsWithDefaults } from "@/engine/options.js";
import { frame } from "@/engine/page.js";
import { luminance, toneFor } from "@/engine/core/tokens.js";
import { getTheme } from "../registry";

const theme = getTheme("deco")!;
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

function render(kind: string, own: Record<string, unknown>) {
  const piece = theme.pieces.find((p) => p.kind === kind)!;
  const project = sampleProject({ lang: "id" });
  const options = optionsWithDefaults(piece, own);
  const paper = typeof piece.paperFor === "function" ? piece.paperFor(options) : piece.papers[0];
  return piece.render({ project, texts: resolveTexts(theme.texts, "id", project.texts), options, paper, lang: "id", theme, assetUrl: (f: string) => f });
}

describe("Midnight Deco", () => {
  it("prints on midnight navy by default, with an ivory stock", () => {
    expect(theme.tokens!.palette.paper).toBe("#14213D");
    expect(theme.stocks.map((s) => s.id)).toEqual(["midnight", "ivory"]);
  });

  it("keeps text and small labels legible on every stock", () => {
    for (const s of theme.tokens!.stocks) {
      const t = toneFor(theme.tokens, s.id);
      expect(s.labelColor, s.id).toBeTruthy();
      expect(contrast(t.label, t.paper), `${s.id} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.muted, t.paper), `${s.id} kicker`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, t.paper), `${s.id} ink`).toBeGreaterThanOrEqual(7);
      expect(contrast(t.names, t.paper), `${s.id} names`).toBeGreaterThanOrEqual(7);
    }
  });

  // A navy flood must run into the bleed, or a cut a hair outside the trim shows a white edge.
  it("runs the stock colour into the bleed on the pieces printed one to a sheet", () => {
    for (const s of theme.tokens!.stocks) {
      for (const kind of ["brochure", "guest-book"]) {
        const piece = theme.pieces.find((p) => p.kind === kind)!;
        expect(piece.bleed).toBe(true);
        for (const page of render(kind, { stock: s.id }).pages) {
          const svg = String(frame(page, { bleed: true }).svg);
          expect(svg, `${kind} ${s.id}`).toMatch(new RegExp(`^<svg[^>]*><rect x="5" y="5" width="[\\d.]+" height="[\\d.]+" fill="${s.color}"/>`));
        }
      }
      // the banner carries its own bleed: the stock colour fills the whole page, trim and bleed
      const [banner] = render("welcome-banner", { stock: s.id }).pages;
      expect(String(banner.svg)).toMatch(new RegExp(`<rect width="${banner.w}" height="${banner.h}" fill="${s.color}"/>`));
    }
  });
});
