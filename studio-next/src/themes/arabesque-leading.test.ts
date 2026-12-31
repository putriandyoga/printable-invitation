// Arabesque's looser leading (round 9: names lh 1.2, "&" lh 1.32) is kept only where it costs no
// row any of its size: a stack that has to give, or whose rows would land in a narrower band, falls
// back to the usual leading (lhTight). These are the rows of the pieces where the looser leading
// first made rows smaller, as c99907b (before it) printed them; every one must print at least as large.
import { describe, expect, it } from "vitest";
import { longProject, sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { optionsWithDefaults } from "@/engine/options.js";
import { listThemes } from "./registry";

type Piece = { id: string; papers: { id: string }[]; defaultPaper?: string; render: (a: unknown) => unknown };
const unescape = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

function rows(pieceId: string, fixture: string, lang: string) {
  const theme = listThemes().find((t) => t.id === "arabesque")!;
  const piece = (theme.pieces as unknown as Piece[]).find((p) => p.id === pieceId)!;
  const base = fixture === "standard" ? sampleProject({ lang }) : longProject({ lang, longer: fixture === "longer" });
  const paper = piece.papers.find((p) => p.id === piece.defaultPaper) || piece.papers[0];
  const res = piece.render({
    project: { ...base, photos: ["a.jpg"] }, texts: resolveTexts(theme.texts, lang, {}), options: optionsWithDefaults(piece as never, {}),
    paper, lang, theme, assetUrl: (f: string) => `/files/x/${f}`,
  }) as { pages: { svg?: string }[] };
  const svg = res.pages.map((p) => p.svg || "").join("");
  return [...svg.matchAll(/<text [^>]*font-size="([\d.]+)"[^>]*>([^<]+)/g)].map((m) => ({ text: unescape(m[2]).trim(), size: Number(m[1]) }));
}

// [text, size] at c99907b: names, "&", titles, kickers, dates and table numbers
const WAS: Record<string, [string, number][]> = {
  "guest-book long id": [["Buku Tamu", 22], ["PUTRI NABELLA", 12], ["&", 13], ["MUHAMMAD YOGA ADHA", 12], ["MINGGU, 17 JANUARI 2027", 3.8], ["PUTRI NABELLA RAMADHANI", 3.93], ["&", 5.41], ["MUHAMMAD YOGA ADHA PRATAMA WICAKSONO", 3.93], ["MINGGU, 17 JANUARI 2027", 2.5], ["17 · 01 · 2027", 3.2], ["PUTRI NABELLA RAMADHANI", 6.4], ["&", 7], ["MUHAMMAD YOGA ADHA", 6.4]],
  "guest-book long en": [["Guest Book", 22], ["PUTRI NABELLA", 12], ["&", 13], ["MUHAMMAD YOGA ADHA", 12], ["SUNDAY, 17 JANUARY 2027", 3.8], ["PUTRI NABELLA RAMADHANI", 3.93], ["&", 5.41], ["MUHAMMAD YOGA ADHA PRATAMA WICAKSONO", 3.93], ["SUNDAY, 17 JANUARY 2027", 2.5], ["17 · 01 · 2027", 3.2], ["PUTRI NABELLA RAMADHANI", 6.4], ["&", 7], ["MUHAMMAD YOGA ADHA", 6.4]],
  "guest-book longer id": [["Buku Tamu", 22], ["PUTRI NABELLA RAMADHANI", 10.83], ["&", 13], ["MUHAMMAD YOGA ADHA", 10.83], ["MINGGU, 17 JANUARI 2027", 3.8], ["PUTRI NABELLA RAMADHANI KUSUMAWARDHANI", 3.93], ["&", 5.41], ["MUHAMMAD YOGA ADHA PRATAMA WICAKSONO", 3.93], ["MINGGU, 17 JANUARI 2027", 2.5], ["17 · 01 · 2027", 3.2], ["PUTRI NABELLA RAMADHANI", 6.4], ["&", 7], ["MUHAMMAD YOGA ADHA", 6.4]],
  "guest-book longer en": [["Guest Book", 22], ["PUTRI NABELLA RAMADHANI", 10.83], ["&", 13], ["MUHAMMAD YOGA ADHA", 10.83], ["SUNDAY, 17 JANUARY 2027", 3.8], ["PUTRI NABELLA RAMADHANI KUSUMAWARDHANI", 3.93], ["&", 5.41], ["MUHAMMAD YOGA ADHA PRATAMA WICAKSONO", 3.93], ["SUNDAY, 17 JANUARY 2027", 2.5], ["17 · 01 · 2027", 3.2], ["PUTRI NABELLA RAMADHANI", 6.4], ["&", 7], ["MUHAMMAD YOGA ADHA", 6.4]],
  "wish-cards long id": [["Titip Ucapan & Doa", 17.6], ["PUTRI NABELLA", 12], ["&", 12], ["MUHAMMAD YOGA ADHA", 12], ["MINGGU, 17 JANUARI 2027", 3.6], ["PUTRI NABELLA RAMADHANI", 2.78], ["&", 3.83], ["MUHAMMAD YOGA ADHA PRATAMA WICAKSONO", 2.78], ["MINGGU, 17 JANUARI 2027", 2.5]],
  "wish-cards long en": [["Leave us a little wish", 16.84], ["PUTRI NABELLA", 12], ["&", 12], ["MUHAMMAD YOGA ADHA", 12], ["SUNDAY, 17 JANUARY 2027", 3.6], ["PUTRI NABELLA RAMADHANI", 2.78], ["&", 3.83], ["MUHAMMAD YOGA ADHA PRATAMA WICAKSONO", 2.78], ["SUNDAY, 17 JANUARY 2027", 2.5]],
  "wish-cards longer id": [["Titip Ucapan & Doa", 18.21], ["PUTRI NABELLA RAMADHANI", 10.82], ["&", 12], ["MUHAMMAD YOGA ADHA", 10.82], ["MINGGU, 17 JANUARI 2027", 3.6], ["PUTRI NABELLA RAMADHANI KUSUMAWARDHANI", 2.78], ["&", 3.83], ["MUHAMMAD YOGA ADHA PRATAMA WICAKSONO", 2.78], ["MINGGU, 17 JANUARI 2027", 2.5]],
  "wish-cards longer en": [["Leave us a little wish", 17.42], ["PUTRI NABELLA RAMADHANI", 10.82], ["&", 12], ["MUHAMMAD YOGA ADHA", 10.82], ["SUNDAY, 17 JANUARY 2027", 3.6], ["PUTRI NABELLA RAMADHANI KUSUMAWARDHANI", 2.78], ["&", 3.83], ["MUHAMMAD YOGA ADHA PRATAMA WICAKSONO", 2.78], ["SUNDAY, 17 JANUARY 2027", 2.5]],
  "welcome-banner standard id": [["Selamat Datang", 16.06], ["DI ACARA PERNIKAHAN", 3.6], ["PUTRI", 13], ["&", 11.05], ["YOGA", 13], ["17 · 01 · 2027", 6]],
  "welcome-banner standard en": [["Welcome", 19], ["TO THE WEDDING OF", 3.6], ["PUTRI", 13], ["&", 11.05], ["YOGA", 13], ["17 · 01 · 2027", 6]],
  "welcome-banner long id": [["Selamat Datang", 15.58], ["DI ACARA PERNIKAHAN", 2.95], ["PUTRI NABELLA", 10.66], ["&", 9.06], ["MUHAMMAD YOGA ADHA", 7.44], ["17 · 01 · 2027", 4.92]],
  "welcome-banner long en": [["Welcome", 15.58], ["TO THE WEDDING OF", 2.95], ["PUTRI NABELLA", 10.66], ["&", 9.06], ["MUHAMMAD YOGA ADHA", 7.44], ["17 · 01 · 2027", 4.92]],
  "welcome-banner longer id": [["Selamat Datang", 16.03], ["DI ACARA PERNIKAHAN", 3.6], ["PUTRI NABELLA RAMADHANI", 7.02], ["&", 11.05], ["MUHAMMAD YOGA ADHA", 7.39], ["17 · 01 · 2027", 6]],
  "welcome-banner longer en": [["Welcome", 19], ["TO THE WEDDING OF", 3.6], ["PUTRI NABELLA RAMADHANI", 7.02], ["&", 11.05], ["MUHAMMAD YOGA ADHA", 7.39], ["17 · 01 · 2027", 6]],
  "table-numbers long id": [["MEJA", 3.8], ["1", 43.7], ["PUTRI NABELLA RAMADHANI", 3.79], ["&", 4.56], ["MUHAMMAD YOGA ADHA", 3.79], ["17 · 01 · 2027", 2.5], ["2", 43.7], ["3", 43.7], ["4", 43.7], ["5", 43.7], ["6", 43.7], ["7", 43.7], ["8", 43.7], ["9", 43.7], ["10", 43.7]],
  "table-numbers long en": [["TABLE", 3.8], ["1", 43.7], ["PUTRI NABELLA RAMADHANI", 3.79], ["&", 4.56], ["MUHAMMAD YOGA ADHA", 3.79], ["17 · 01 · 2027", 2.5], ["2", 43.7], ["3", 43.7], ["4", 43.7], ["5", 43.7], ["6", 43.7], ["7", 43.7], ["8", 43.7], ["9", 43.7], ["10", 43.7]],
  "table-numbers longer id": [["MEJA", 3.6], ["1", 41.4], ["PUTRI NABELLA RAMADHANI", 3.79], ["&", 4.32], ["MUHAMMAD YOGA ADHA", 3.79], ["17 · 01 · 2027", 2.5], ["2", 41.4], ["3", 41.4], ["4", 41.4], ["5", 41.4], ["6", 41.4], ["7", 41.4], ["8", 41.4], ["9", 41.4], ["10", 41.4]],
  "table-numbers longer en": [["TABLE", 3.6], ["1", 41.4], ["PUTRI NABELLA RAMADHANI", 3.79], ["&", 4.32], ["MUHAMMAD YOGA ADHA", 3.79], ["17 · 01 · 2027", 2.5], ["2", 41.4], ["3", 41.4], ["4", 41.4], ["5", 41.4], ["6", 41.4], ["7", 41.4], ["8", 41.4], ["9", 41.4], ["10", 41.4]],};

describe("Arabesque's leading never makes a row smaller than c99907b", () => {
  it.each(Object.keys(WAS))("%s", (key) => {
    const [piece, fixture, lang] = key.split(" ");
    const now = rows(piece, fixture, lang);
    for (const [text, size] of WAS[key]) {
      const best = Math.max(0, ...now.filter((r) => r.text === text).map((r) => r.size));
      expect(best, `${text}`).toBeGreaterThanOrEqual(size - 0.005);
    }
  });

  it("the standard couple's names print at one size on the welcome banner", () => {
    for (const lang of ["id", "en"]) {
      const now = rows("welcome-banner", "standard", lang);
      expect(now.find((r) => r.text === "YOGA")!.size, lang).toBe(now.find((r) => r.text === "PUTRI")!.size);
    }
  });
});
