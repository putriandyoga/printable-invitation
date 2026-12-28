import { describe, expect, it } from "vitest";
import { sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { frame } from "@/engine/page.js";
import { getTheme, listThemes, publicTheme } from "./registry";
import { PIECE_KINDS } from "./types";

const theme = getTheme("sunflower")!;

describe("registry", () => {
  it("lists sunflower and finds it by id", () => {
    expect(listThemes().map((t) => t.id)).toContain("sunflower");
    expect(getTheme("nope")).toBeUndefined();
    expect(theme.fontsHref).toBe("/themes/sunflower/fonts.css");
    expect(theme.preview).toBe("/themes/sunflower/preview.png");
  });

  it("has the 10 bespoke Sunflower pieces, each with a valid kind", () => {
    expect(theme.pieces).toHaveLength(10);
    for (const p of theme.pieces) expect(PIECE_KINDS).toContain(p.kind);
    const kinds = Object.fromEntries(theme.pieces.map((p) => [p.id, p.kind]));
    expect(kinds["invitation-flat"]).toBe("invitation");
    expect(kinds["guest-book"]).toBe("guest-book");
    expect(kinds["wish-cards"]).toBe("wish-cards");
    expect(kinds["welcome-banner"]).toBe("welcome-banner");
    for (const id of ["keepsake-set", "date-night", "voting-poster", "invitation-folded", "keepsake-props", "keepsake-props-gold"]) {
      expect(kinds[id]).toBe("extra");
    }
  });

  for (const lang of ["id", "en"]) {
    it(`renders every piece of sampleProject() in ${lang} on its default paper`, () => {
      const project = sampleProject({ lang });
      for (const piece of theme.pieces) {
        const options = {};
        const paper = typeof piece.paperFor === "function"
          ? piece.paperFor(options)
          : piece.papers.find((p) => p.id === piece.defaultPaper) ?? piece.papers[0];
        const out = piece.render({
          project, texts: resolveTexts(theme.texts, lang, {}), options, paper, lang, theme,
          assetUrl: (f: string) => `/files/x/photos/${encodeURIComponent(f)}`,
        });
        expect(out.pages.length, piece.id).toBeGreaterThan(0);
        for (const page of out.pages) {
          const framed = frame(page, { bleed: false });
          expect(framed.w, piece.id).toBeGreaterThan(0);
        }
      }
    });
  }

  it("publicTheme is JSON-safe", () => {
    const pub = publicTheme(theme);
    expect(JSON.parse(JSON.stringify(pub))).toEqual(pub);
    expect(pub).not.toHaveProperty("texts");
    expect(pub.pieces).toHaveLength(10);
    expect(pub.pieces[0]).toHaveProperty("kind");
    expect(JSON.stringify(pub)).not.toContain("render");
  });
});

describe("publicTheme optional fields", () => {
  it("carries suggestsIslamic and displayFont when set, omits them otherwise", () => {
    const t = listThemes()[0];
    expect(publicTheme(t)).not.toHaveProperty("suggestsIslamic");
    expect(publicTheme({ ...t, suggestsIslamic: true })).toMatchObject({ suggestsIslamic: true, displayFont: t.displayFont });
  });
});
