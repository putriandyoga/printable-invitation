// What a printed proof showed up, checked for every theme: no faked italics, hairlines a home
// printer holds, legible script lines, and Deco's corner fans.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { optionsWithDefaults } from "@/engine/options.js";
import { TYPE, styleOf } from "@/engine/core/layout.js";
import { contrast, fontOf, toneFor } from "@/engine/core/tokens.js";
import { listThemes, getTheme } from "./registry";
import type { ThemeEntry } from "./types";

const pub = path.join(process.cwd(), "public");
const css = (id: string) => fs.readFileSync(path.join(pub, "themes", id, "fonts.css"), "utf8");
// the font-style values fonts.css declares for a family
function stylesOf(sheet: string, family: string) {
  const out = new Set<string>();
  for (const block of sheet.split("@font-face").slice(1)) {
    if (!block.includes(`font-family: "${family}"`)) continue;
    out.add(/font-style:\s*(\w+)/.exec(block)?.[1] || "normal");
  }
  return out;
}

const withPhoto = () => ({ ...sampleProject({ lang: "id" }), photos: ["x.jpg"] });

function render(theme: ThemeEntry, kind: string, own: Record<string, unknown> = {}, project = sampleProject({ lang: "id" })) {
  const piece = theme.pieces.find((p) => p.kind === kind && p.core)!;
  const options = optionsWithDefaults(piece, own);
  const paper = typeof piece.paperFor === "function" ? piece.paperFor(options) : piece.papers[0];
  return piece.render({ project, texts: resolveTexts(theme.texts, "id", project.texts), options, paper, lang: "id", theme, assetUrl: (f: string) => f });
}
const svgOf = (out: { pages: { svg?: string }[] }) => out.pages.map((p) => p.svg || "").join("\n");

describe("type the fonts can print", () => {
  for (const t of listThemes()) {
    it(`${t.id}: sets no italic its font has no italic face for (the browser would slant it)`, () => {
      const sheet = css(t.id);
      for (const role of Object.keys(TYPE)) {
        const st = styleOf(t.tokens, role);
        if (!st.italic) continue;
        const family = fontOf(t.tokens, st.font).split(",")[0].replace(/["']/g, "").trim();
        expect(stylesOf(sheet, family), `${role} in ${family}`).toContain("italic");
      }
    });
  }
});

describe("hairlines", () => {
  const widths = (svg: string) => [...svg.matchAll(/stroke-width="([\d.]+)"/g)].map((m) => Number(m[1]));
  for (const id of ["ivory", "deco"]) {
    it(`${id}: draws no line finer than 0.12 mm`, () => {
      const theme = getTheme(id)!;
      for (const s of theme.tokens!.stocks) {
        for (const kind of ["invitation", "save-the-date", "brochure", "guest-book", "menu", "favor-tags", "welcome-banner"]) {
          const out = render(theme, kind, { stock: s.id });
          const thin = widths(svgOf(out)).filter((w) => w < 0.12);
          expect(thin, `${kind} on ${s.id}`).toEqual([]);
        }
      }
    });
  }
  it("hydrangea: keeps the monogram's rings at 0.12 mm or more", () => {
    const theme = getTheme("hydrangea")!;
    const out = render(theme, "brochure");
    const ring = /<circle [^>]*stroke-opacity=".6" stroke-width="([\d.]+)"\/>/.exec(svgOf(out));
    expect(Number(ring![1])).toBeGreaterThanOrEqual(0.12);
  });
});

describe("small script lines", () => {
  // Deco's thin Italianno in the ivory stock's gold accent was 3.55:1
  for (const t of [getTheme("deco")!]) {
    it(`${t.id}: prints them at 4.5:1 or more on every stock`, () => {
      for (const s of t.tokens!.stocks) {
        const tone = toneFor(t.tokens, s.id);
        expect(contrast(tone.script, tone.paper), s.id).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

describe("the save-the-date's day disc", () => {
  it("is a lighter emerald on Arabesque's emerald card, with the number legible on it", () => {
    const t = getTheme("arabesque")!;
    const tone = toneFor(t.tokens, "emerald");
    expect(tone.day).toBe("#2E6B52");
    expect(contrast(tone.names, tone.day)).toBeGreaterThanOrEqual(4.5);
    expect(svgOf(render(t, "save-the-date", { stock: "emerald" }))).toContain('fill="#2E6B52"');
  });
});

describe("Midnight Deco's corner fans", () => {
  const theme = getTheme("deco")!;
  // the fans' quarter pies on paper (the hubs are filled with the accent): their radii
  const paper = theme.tokens!.palette.paper;
  const fans = (svg: string) => [...svg.matchAll(new RegExp(`<path d="M[\\d.]+ [\\d.]+L[\\d.]+ [\\d.]+A([\\d.]+) [\\d.]+ 0 0 1 [\\d.]+ [\\d.]+Z" fill="${paper}"/>`, "g"))].map((m) => Number(m[1]));
  const front = (own: Record<string, unknown>) => {
    const out = render(theme, "invitation", own, withPhoto());
    // the first card of the fronts sheet
    return /<g data-card="0"[^>]*>([\s\S]*?)<\/g><g data-card="1"/.exec(out.pages[0].svg!)![1];
  };
  const firstCard = (svg: string) => /<g data-card="0"[^>]*>([\s\S]*?)<\/g><g data-card="1"/.exec(svg)![1];
  // the rays of each fan: one path per fan, its M commands are the rays
  const rayCounts = (svg: string) => [...svg.matchAll(/<path d="((?:M[\d.]+ [\d.]+L[\d.]+ [\d.]+)+)" fill="none" stroke="[^"]+" stroke-width="[\d.]+"/g)].map((m) => m[1].split("M").length - 1);
  it("are all one size on a card, about 14 mm across on an A5 card, with 11 rays", () => {
    for (const layout of ["classic", "photo-top"]) {
      const radii = fans(front({ layout }));
      expect(radii.length, layout).toBeGreaterThanOrEqual(2);
      expect(new Set(radii).size, `${layout}: ${radii}`).toBe(1);
      expect(radii[0], layout).toBeGreaterThanOrEqual(13);
      expect(radii[0], layout).toBeLessThanOrEqual(14);
    }
    expect(rayCounts(front({ layout: "classic" }))).toContain(11);
    // the back asks for 26 mm corners at the top and 18 at the bottom: all four fans still match
    const back = fans(firstCard(render(theme, "invitation", {}, withPhoto()).pages[1].svg!));
    expect(back).toHaveLength(4);
    expect(new Set(back).size, `${back}`).toBe(1);
    // the save the date's photo front asks for 24 and 18 mm
    const card = firstCard(render(theme, "save-the-date", {}, withPhoto()).pages[0].svg!);
    expect(new Set(fans(card)).size).toBe(1);
    expect(fans(card)).toHaveLength(2);
  });
  it("stay off the photo and off a card with no frame", () => {
    // photo on top: the two bottom fans only (none across the photo's top corner)
    expect(fans(front({ layout: "photo-top" }))).toHaveLength(2);
    // full photo: no frame, so no fans floating in the paper band
    expect(fans(front({ layout: "photo-full" }))).toHaveLength(0);
  });
});

describe("white margin for home printers", () => {
  // the guide promises it for these pieces in every theme, bespoke pieces included
  const KINDS = ["invitation", "save-the-date", "thank-you", "table-numbers", "menu", "wish-cards"];
  for (const t of listThemes()) {
    it(`${t.id}: every sheet of cards offers it`, () => {
      const pieces = t.pieces.filter((p) => KINDS.includes(p.kind));
      expect(pieces.map((p) => p.kind).sort()).toEqual([...KINDS].sort());
      for (const p of pieces) expect(p.options.some((o) => o.key === "homeMargin"), p.id).toBe(true);
    });
  }
});
