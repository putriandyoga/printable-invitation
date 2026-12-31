import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { frame } from "@/engine/page.js";
import { getTheme, listThemes, publicTheme } from "./registry";
import { PIECE_KINDS } from "./types";

const theme = getTheme("sunflower")!;
const CORE_FOR_SUNFLOWER = ["save-the-date", "brochure", "thank-you", "table-numbers", "menu", "favor-tags", "photo-prints"];

describe("registry", () => {
  it("lists sunflower and finds it by id", () => {
    expect(listThemes().map((t) => t.id)).toContain("sunflower");
    expect(getTheme("nope")).toBeUndefined();
    expect(theme.fontsHref).toBe("/themes/sunflower/fonts.css");
    expect(theme.preview).toBe("/themes/sunflower/preview.png");
  });

  // Ruling R1: the 10 bespoke pieces, plus the core pieces for the kinds Sunflower has none of.
  it("has the 10 bespoke Sunflower pieces and the core pieces it lacks, each with a valid kind", () => {
    expect(theme.pieces).toHaveLength(10 + CORE_FOR_SUNFLOWER.length);
    expect(theme.pieces.slice(10).map((p) => p.id)).toEqual(CORE_FOR_SUNFLOWER);
    for (const p of theme.pieces) expect(PIECE_KINDS).toContain(p.kind);
    // one piece id per piece, and no core kind duplicates a bespoke one
    expect(new Set(theme.pieces.map((p) => p.id)).size).toBe(theme.pieces.length);
    const bespokeKinds = new Set(theme.pieces.slice(0, 10).map((p) => p.kind));
    for (const k of CORE_FOR_SUNFLOWER) expect(bespokeKinds.has(k as never)).toBe(false);
    const kinds = Object.fromEntries(theme.pieces.map((p) => [p.id, p.kind]));
    expect(kinds["invitation-flat"]).toBe("invitation");
    expect(kinds["guest-book"]).toBe("guest-book");
    expect(kinds["wish-cards"]).toBe("wish-cards");
    expect(kinds["welcome-banner"]).toBe("welcome-banner");
    for (const id of ["keepsake-set", "date-night", "voting-poster", "invitation-folded", "keepsake-props", "keepsake-props-gold"]) {
      expect(kinds[id]).toBe("extra");
    }
    // the spec: every theme offers all 11 kinds
    expect(new Set(theme.pieces.map((p) => p.kind))).toEqual(new Set(PIECE_KINDS));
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
    expect(pub.pieces).toHaveLength(10 + CORE_FOR_SUNFLOWER.length);
    expect(pub.tokens?.palette.paper).toBe("#FFFFFF");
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

// Every installed theme, the scaffolded ones included.
describe("every theme", () => {
  const pub = path.join(import.meta.dirname, "..", "..", "public");

  it("has a unique id", () => {
    const ids = listThemes().map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const t of listThemes()) {
    it(`${t.id}: offers every kind, with its fonts, licence and preview as local files`, () => {
      const kinds = new Set(t.pieces.map((p) => p.kind));
      for (const k of PIECE_KINDS.filter((k) => k !== "extra")) expect(kinds.has(k), k).toBe(true);
      expect(new Set(t.pieces.map((p) => p.id)).size).toBe(t.pieces.length);
      expect(t.fontsHref).toBe(`/themes/${t.id}/fonts.css`);
      expect(t.preview).toBe(`/themes/${t.id}/preview.png`);
      expect(fs.existsSync(path.join(pub, t.preview)), "preview.png (bun scripts/theme-sheet.mjs <id>)").toBe(true);
      const dir = path.join(pub, "themes", t.id);
      const css = fs.readFileSync(path.join(dir, "fonts.css"), "utf8");
      const urls = [...css.matchAll(/url\(["']?([^"')]+)/g)].map((m) => m[1]);
      expect(urls.length).toBeGreaterThan(0);
      for (const u of urls) {
        expect(u, "fonts are local files").not.toMatch(/^(https?:|\/\/)/);
        expect(fs.existsSync(path.resolve(dir, u)), u).toBe(true);
      }
      expect(fs.readdirSync(path.join(dir, "fonts")).some((f) => /^OFL.*\.txt$/.test(f)), "an OFL licence").toBe(true);
      for (const role of ["display", "serif", "sans", "script"]) {
        const family = String(t.tokens?.fonts[role]).split(",")[0].replace(/["']/g, "").trim();
        expect(css, `${role}: ${family}`).toContain(`font-family: "${family}"`);
      }
    });
  }
});

// The SIL OFL forbids a Modified Version (a subset is one) to keep a Reserved Font Name as its
// name. The fonts are Google Fonts' latin and latin-ext subsets, so a family named in fonts.css
// must not use a name its licence reserves. Still to rename (docs/backlog.md, "Nine font
// families keep a name their licence reserves"): these, kept under their names for now.
const RESERVED_STILL_IN_USE = [
  "boho: Lora", "boho: Sacramento", "deco: Josefin Sans", "peony: Lato", "peony: Parisienne",
  "peony: Playfair Display", "tropical: Dancing Script", "tropical: Marcellus", "tropical: Raleway",
];
describe("font licences", () => {
  it("no theme names a font family with a name its licence reserves (apart from the listed ones)", () => {
    const pub = path.join(import.meta.dirname, "..", "..", "public");
    const found: string[] = [];
    for (const t of listThemes()) {
      const dir = path.join(pub, "themes", t.id);
      const reserved = fs.readdirSync(path.join(dir, "fonts")).filter((f) => /^OFL.*\.txt$/.test(f)).flatMap((f) => {
        const text = fs.readFileSync(path.join(dir, "fonts", f), "utf8");
        // "with Reserved Font Name 'Cinzel'", "with Reserved Font Names "Marcellus"", "... EURM10."
        return [...text.matchAll(/with Reserved Font Names? +["']?([^"'.,\n]+)/g)].map((m) => m[1].trim());
      });
      const css = fs.readFileSync(path.join(dir, "fonts.css"), "utf8");
      const families = new Set([...css.matchAll(/font-family:\s*"([^"]+)"/g)].map((m) => m[1]));
      for (const fam of families) if (reserved.some((r) => fam.toLowerCase().includes(r.toLowerCase()))) found.push(`${t.id}: ${fam}`);
    }
    expect(found.sort()).toEqual([...RESERVED_STILL_IN_USE].sort());
  });
});
