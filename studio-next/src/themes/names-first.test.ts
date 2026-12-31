// With a bride's name longer than the long-name fixture's, the couple's names give first when a
// stack is short of room (layout.js NAMES_FLOOR): the dates and titles below print no smaller than
// they did before the measured widths of round 5 (d8466c9), on pages where nothing overflowed then.
// The minimums are the sizes d8466c9 printed with this fixture.
import { describe, expect, it } from "vitest";
import { longProject, sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { optionsWithDefaults } from "@/engine/options.js";
import { listThemes } from "./registry";

type Piece = { id: string; papers: { id: string }[]; defaultPaper?: string; render: (a: unknown) => unknown };

function texts(themeId: string, pieceId: string, options: Record<string, unknown>, lang: string) {
  const theme = listThemes().find((t) => t.id === themeId)!;
  const piece = (theme.pieces as unknown as Piece[]).find((p) => p.id === pieceId)!;
  const project = { ...longProject({ lang, longer: true }), photos: ["a.jpg"] };
  const paper = piece.papers.find((p) => p.id === piece.defaultPaper) || piece.papers[0];
  const res = piece.render({
    project, texts: resolveTexts(theme.texts, lang, {}), options: optionsWithDefaults(piece as never, options),
    paper, lang, theme, assetUrl: (f: string) => `/files/x/${f}`,
  }) as { pages: { svg: string }[]; warnings: string[] };
  const svg = res.pages[0].svg;
  return { warnings: res.warnings, list: [...svg.matchAll(/<text [^>]*font-size="([\d.]+)"[^>]*>([^<]+)/g)].map((m) => ({ text: m[2], size: Number(m[1]) })) };
}

const DATE = /2027/;
const TITLE = /^(Selamat Datang|Welcome|Terima Kasih|Thank you)$/;
const NAME = /^(PUTRI|Putri) NABELLA|^Putri Nabella/i;
// [theme, piece, options, the date's and the title's size at d8466c9]
const CASES: [string, string, Record<string, unknown>, { date: number; title?: number }][] = [
  ["tropical", "invitation", { layout: "photo-top" }, { date: 4.14 }],
  ["hydrangea", "invitation", { layout: "photo-top" }, { date: 4.14 }],
  ["peony", "invitation", { layout: "photo-top" }, { date: 4.14 }],
  ["deco", "invitation", { layout: "photo-top" }, { date: 3.77 }],
  ["deco", "invitation", { layout: "photo-full" }, { date: 3.96 }],
  ["kawung", "invitation", { layout: "photo-full" }, { date: 3.08 }],
  ["deco", "welcome-banner", { photo: "" }, { date: 3.7, title: 10.36 }],
  // the names sat at 7 pt in a corner's band: they are freed, and the title keeps its size
  ["eucalyptus", "thank-you", { photo: "none" }, { date: 2.8, title: 13 }],
];

describe("a longer bride's name", () => {
  it.each(CASES)("%s %s %j: the date and the title print no smaller than before round 5", (theme, piece, options, was) => {
    for (const lang of ["id", "en"]) {
      const { list, warnings } = texts(theme, piece, options, lang);
      const date = list.find((t) => DATE.test(t.text))!;
      expect(date.size, `${lang} ${date.text}`).toBeGreaterThanOrEqual(was.date);
      if (was.title) expect(list.find((t) => TITLE.test(t.text))!.size, lang).toBeGreaterThanOrEqual(was.title);
      // the names give, but no further than 7 pt
      for (const t of list.filter((x) => NAME.test(x.text))) expect(t.size, `${lang} ${t.text}`).toBeGreaterThanOrEqual(2.47);
      expect(warnings.filter((w) => /too long|doesn't fit/.test(w)), lang).toEqual([]);
    }
  });
});

// Ordinary two- and three-word names, set as the couple's names: no piece of any theme, in any of
// its layouts or styles, prints "doesn't fit" or "too long". (The names' search for the largest
// share that fits once settled on a taller placement that no longer fitted, and printed smaller.)
const ORDINARY: [string, string][] = [
  ["Siti Nur Aisyah Humaira", "Ahmad Fauzan Alfarizi"],
  ["Anastasia Kirana", "Bartholomeus Aryasatya"],
];
type FullPiece = Piece & { options?: { key: string; default?: unknown; choices?: ({ value?: unknown } | string)[] }[] };
const variantsOf = (piece: FullPiece) => [{}, ...(piece.options || [])
  .filter((o) => (o.key === "layout" || o.key === "style") && Array.isArray(o.choices))
  .flatMap((o) => o.choices!.map((c) => (typeof c === "string" ? c : c.value)).filter((v) => v !== o.default).map((v) => ({ [o.key]: v })))];

describe("ordinary names", () => {
  const runs = listThemes().flatMap((t) => ORDINARY.map(([bride, groom]) => [t.id, bride, groom] as const));
  it.each(runs)("%s: %s & %s fit every piece, layout and style", (id, bride, groom) => {
    const problems: string[] = [];
    for (const theme of listThemes().filter((t) => t.id === id)) {
      for (const piece of theme.pieces as unknown as FullPiece[]) {
        for (const options of variantsOf(piece)) {
          for (const lang of ["id", "en"]) {
            const base = sampleProject({ lang });
            const project = {
              ...base, photos: ["a.jpg", "b.jpg"],
              couple: { bride: { ...base.couple.bride, short: bride, full: bride }, groom: { ...base.couple.groom, short: groom, full: groom } },
            };
            const paper = piece.papers.find((p) => p.id === piece.defaultPaper) || piece.papers[0];
            const res = piece.render({
              project, texts: resolveTexts(theme.texts, lang, {}), options: optionsWithDefaults(piece as never, options),
              paper, lang, theme, assetUrl: (f: string) => `/files/x/${f}`,
            }) as { warnings: string[] };
            for (const w of res.warnings.filter((x) => /too long|doesn't fit|smaller than 7 pt/.test(x))) problems.push(`${theme.id} ${piece.id} ${JSON.stringify(options)} ${lang}: ${w}`);
          }
        }
      }
    }
    expect(problems).toEqual([]);
  }, 30_000);
});
