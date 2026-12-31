// The Boho welcome banner without a photo, with long names (decisions.md, "Balancing the couple's
// names on the Boho welcome banner"): the two names stay close in size (the groom at least 60 % of
// the bride), and the title, date and "&" give no more than 15 % of their size for it.
import { describe, expect, it } from "vitest";
import { longProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { optionsWithDefaults } from "@/engine/options.js";
import { listThemes } from "./registry";

type Piece = { id: string; papers: { id: string }[]; defaultPaper?: string; render: (a: unknown) => unknown };

function rows(longer: boolean, lang: string) {
  const theme = listThemes().find((t) => t.id === "boho")!;
  const piece = (theme.pieces as unknown as Piece[]).find((p) => p.id === "welcome-banner")!;
  const res = piece.render({
    project: longProject({ lang, longer }), texts: resolveTexts(theme.texts, lang, {}), options: optionsWithDefaults(piece as never, {}),
    paper: piece.papers.find((p) => p.id === piece.defaultPaper) || piece.papers[0], lang, theme, assetUrl: (f: string) => `/files/x/${f}`,
  }) as { pages: { svg: string }[] };
  return [...res.pages[0].svg.matchAll(/<text [^>]*font-size="([\d.]+)"[^>]*>([^<]+)/g)].map((m) => ({ text: m[2].replace(/&amp;/g, "&"), size: Number(m[1]) }));
}

describe("Boho welcome banner, long names, no photo", () => {
  it.each([[false, "id"], [false, "en"], [true, "id"], [true, "en"]] as const)("longer %s, %s", (longer, lang) => {
    const r = rows(longer, lang);
    const size = (re: RegExp) => r.find((x) => re.test(x.text))!.size;
    expect(size(/^(Selamat Datang|Welcome)$/)).toBeGreaterThanOrEqual(19 * 0.85);
    expect(size(/2027/)).toBeGreaterThanOrEqual(6 * 0.85);
    expect(size(/^&$/)).toBeGreaterThanOrEqual(11.05 * 0.85);
    expect(size(/^MUHAMMAD/)).toBeGreaterThanOrEqual(0.6 * size(/^PUTRI/));
  });
});
