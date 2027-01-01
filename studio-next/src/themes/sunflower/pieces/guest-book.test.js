// Ported from studio/test/guest-book.test.js: every case that needs only the engine, with its
// assertions unchanged. The browser, export and parity cases are in test-print/guest-book.test.js.
import { test } from "vitest";
import assert from "node:assert/strict";
import { getTheme } from "@/themes/registry";
import { resolveTexts } from "@/engine/project.js";
import { frame } from "@/engine/page.js";
import { sampleProject as putriYoga } from "@/engine/fixtures.js";

const theme = getTheme("sunflower");
const errors = []; // the registry imports its themes statically: there are no load errors
const piece = theme && theme.pieces.find((p) => p.id === "guest-book");
const A4L = { id: "a4-landscape", w: 297, h: 210 };
const STYLES = ["new", "minimalist", "journal", "prompts", "signin", "table"];

function render(project, options = {}) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  return piece.render({ project, texts, options, paper: A4L, lang: project.lang, theme, assetUrl: (f) => f });
}
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|");
const svgText = (html) => (html.match(/<text[^>]*>[^<]*(?:<tspan[^>]*>[^<]*<\/tspan>[^<]*)?<\/text>/g) || []).join(" ");

test("the guest book piece loads", () => {
  assert.deepEqual(errors, []);
  assert.ok(piece, "guest-book piece loaded");
  assert.deepEqual(piece.papers, [A4L]);
  assert.deepEqual(piece.supports.langs, ["id", "en"]);
  assert.deepEqual(piece.options.map((o) => [o.key, o.type, o.default]), [
    ["style", "choice", "new"], ["pages", "number", 10], ["cols", "number", 3], ["rows", "number", 3], ["gap", "number", 4], ["book", "number", 1],
  ]);
  assert.deepEqual(piece.options[0].choices.map((c) => c.value), STYLES);
  assert.deepEqual(piece.options[0].choices.map((c) => c.label), ["New", "Minimalist", "Journal", "Prompts", "Sign-in", "Table"]);
  assert.deepEqual(piece.options[1].defaultBy, { option: "style", values: { new: 10, minimalist: 10, journal: 10, prompts: 15, signin: 10, table: 10 } });
  assert.deepEqual(piece.options[3].defaultBy.values, { new: 3, minimalist: 3, journal: 3, prompts: 2, signin: 3, table: 3 });
  assert.ok(piece.textKeys.includes("guestBook.taglineSignin") && theme.texts.id["guestBook.taglineSignin"] && theme.texts.en["guestBook.taglineSignin"]);
  assert.ok(piece.options.filter((o) => ["cols", "rows", "gap"].includes(o.key)).every((o) => /card styles only/i.test(o.label)));
  for (const k of ["guestBook.title", "guestBook.tagline", "guestBook.thanks", "guestBook.insideThanks", "guestBook.cardTitle", "guestBook.fromLabel", "guestBook.originLabel", "guestBook.journalHint", "guestBook.tableHeads", "guestBook.questions"]) {
    assert.ok(piece.textKeys.includes(k), k);
    assert.ok(theme.texts.id[k] && theme.texts.en[k], k);
  }
  assert.deepEqual(theme.texts.id["guestBook.questions"], theme.texts.id["wishCards.questions"]);
});

for (const style of STYLES) {
  test(`${style}: cover + pages + back cover, one HTML page each`, () => {
    const all = render(putriYoga(), { style });
    assert.equal(all.pages.length, (style === "prompts" ? 15 : 10) + 2);
    for (const p of all.pages) assert.ok(typeof p.html === "string" && p.w === 297 && p.h === 210 && p.html.includes(`gb-${style}`));
    assert.equal(render(putriYoga(), { style, pages: 3 }).pages.length, 5);
    assert.equal(render(putriYoga(), { style, pages: 500 }).pages.length, 62, "capped at 60 inside pages");
    assert.equal(render(putriYoga(), { style, pages: 0 }).pages.length, 3, "at least 1 inside page");
  });
}

test("card styles follow cols x rows and the gap; journal has two columns", () => {
  const cards = (o) => (render(putriYoga(), { pages: 1, ...o }).pages[1].html.match(/class="pcard"/g) || []).length;
  assert.equal(cards({}), 9);
  assert.equal(cards({ style: "prompts" }), 6, "prompts default to 3 x 2");
  // (the source had 2 x 4: rows now stop at 3, where a card still has a ruled line to write on)
  assert.equal(cards({ cols: 4, rows: 2 }), 8);
  assert.ok(render(putriYoga(), { pages: 1, gap: 7 }).pages[1].html.includes("--gap:7mm"));
  assert.equal((render(putriYoga(), { style: "minimalist", pages: 1 }).pages[1].html.match(/class="pin"/g) || []).length, 9);
  assert.equal((render(putriYoga(), { style: "journal", pages: 1 }).pages[1].html.match(/class="jcol"/g) || []).length, 2);
});

test("the cover and inside pages use the couple's names, dates and texts", () => {
  const out = render(putriYoga(), { pages: 1 });
  const cover = svgText(out.pages[0].html);
  for (const s of ["Guest Book", "Wishes &amp; prayers for our happily ever after", "PUTRI", "YOGA", "17 JANUARY 2027"]) assert.ok(cover.includes(s), `cover: ${s}`);
  const inner = out.pages[1].html;
  for (const s of ["17 JANUARI 2027", "Terima kasih atas doa dan kehadiran Anda", "Dari:", "Alamat:", "Ucapan &amp; Doa:"]) assert.ok(inner.includes(s), `inside: ${s}`);
  const bk = out.pages[2].html;
  for (const s of ["Thank you for being part of our special day", "17 · 01 · 2027", "P <tspan", "</tspan> Y"]) assert.ok(bk.includes(s), `back: ${s}`);
});

test("the header differs: wide for new, tight for the others", () => {
  const head = (style) => render(putriYoga(), { style, pages: 1 }).pages[1].html;
  assert.ok(head("new").includes('y="25.2"') || head("new").includes("25.2H"));
  for (const st of ["minimalist", "journal", "prompts", "signin", "table"]) assert.ok(head(st).includes("23.6H"), st);
  assert.ok(!head("new").includes("23.6H"));
});

test("an English project prints no Indonesian", () => {
  for (const style of STYLES) {
    const out = render(putriYoga({ lang: "en" }), { style, pages: 2 });
    for (const p of out.pages) {
      const text = plain(p.html) + svgText(p.html);
      for (const w of ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut", "Terima kasih", "tulis nama"]) {
        assert.ok(!text.includes(w), `"${w}" on an English ${style} page`);
      }
    }
    const inner = out.pages[1].html;
    assert.ok(inner.includes("17 JANUARY 2027") && inner.includes("Thank you for your prayers"));
  }
  assert.ok(render(putriYoga({ lang: "en" }), { pages: 1 }).pages[1].html.includes("From:"));
});

test("names print as text, escaped", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "<b>x</b>" }, groom: { short: 'A & "B"' } } } });
  for (const style of STYLES) {
    for (const pg of render(p, { style, pages: 1 }).pages) {
      assert.ok(!pg.html.includes("<b>x</b>"), "raw markup");
      assert.ok(pg.html.includes("&lt;B&gt;X&lt;/B&gt;"), "bride, upper case");
      assert.ok(pg.html.includes("A &amp; &quot;B&quot;"), "groom");
    }
  }
  assert.ok(render(p, { pages: 1 }).pages[2].html.includes("&lt; <tspan"), "seal initial escaped");
});

test("framing with bleed keeps an HTML page", () => {
  const fr = frame(render(putriYoga(), { pages: 1 }).pages[1], { bleed: true });
  assert.equal(fr.w, 313);
  assert.ok(fr.html.includes("gb-page"));
});

test("no date: no date text and a warning", () => {
  const p = putriYoga();
  p.events = p.events.map((e) => ({ ...e, date: "" }));
  const out = render(p, { pages: 1 });
  assert.ok(out.warnings.some((w) => /date/i.test(w)));
  assert.ok(!out.pages[1].html.includes("JANUARI"));
});

const pageHtml = (project, options, n = 1) => render(project, options).pages[n].html;
const cntOf = (html, re) => (html.match(re) || []).length;

test("prompts: 6 cards, shuffled questions by the date seed, tick row from the couple", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "Sari" } } } });
  const h = pageHtml(p, { style: "prompts", pages: 3 });
  assert.equal(cntOf(h, /class="row q"/g), 6);
  assert.equal(cntOf(h, /class="row chk"/g), 6);
  assert.ok(h.includes("<em>Sari</em>") && h.includes("<em>Yoga</em>") && h.includes("<em>Dua-duanya</em>"));
  assert.ok(!h.includes("<em>Putri</em>"), "no literal Putri");
  const qs = (n) => [...pageHtml(p, { style: "prompts", pages: 3 }, n).matchAll(/class="row q"><span>([^<]*)</g)].map((m) => m[1]);
  const all = [...qs(1), ...qs(2), ...qs(3)];
  const src = theme.texts.id["guestBook.questions"];
  assert.equal(new Set(all).size, src.length, "3 pages cover each of the 18 questions once");
  assert.deepEqual([...all].sort(), [...src].sort());
  assert.notDeepEqual(all, src, "shuffled");
  const other = putriYoga({ project: { events: putriYoga().events.map((e) => ({ ...e, date: "2027-02-20" })) } });
  const all2 = [1, 2, 3].flatMap((n) => [...pageHtml(other, { style: "prompts", pages: 3 }, n).matchAll(/class="row q"><span>([^<]*)</g)].map((m) => m[1]));
  assert.notDeepEqual(all, all2, "another date, another order");
  assert.equal(render(putriYoga(), { style: "prompts" }).pages.length, 17, "prompts default to 15 pages");
  assert.equal(render(putriYoga(), { style: "prompts" }).guests, 90);
});

test("signin: numbers continue across pages, two tables of 15; table: 20 rows", () => {
  const nums = (h) => [...h.matchAll(/class="no c1">(\d+)</g)].map((m) => Number(m[1]));
  const a = nums(pageHtml(putriYoga(), { style: "signin", pages: 3 }, 1));
  const b = nums(pageHtml(putriYoga(), { style: "signin", pages: 3 }, 2));
  assert.deepEqual(a, Array.from({ length: 30 }, (_, i) => i + 1));
  assert.deepEqual(b, Array.from({ length: 30 }, (_, i) => i + 31));
  assert.equal(cntOf(pageHtml(putriYoga(), { style: "signin", pages: 1 }), /class="tbl"/g), 2);
  const t1 = nums(pageHtml(putriYoga(), { style: "table", pages: 3 }, 1));
  const t2 = nums(pageHtml(putriYoga(), { style: "table", pages: 3 }, 2));
  assert.deepEqual(t1, Array.from({ length: 20 }, (_, i) => i + 1));
  assert.equal(t2[0], 21);
  const th = pageHtml(putriYoga({ lang: "en" }), { style: "table", pages: 1 });
  for (const s of [">No<", ">Name<", ">Address<", ">Signature<"]) assert.ok(th.includes(s), s);
  assert.ok(pageHtml(putriYoga({ lang: "id" }), { style: "table", pages: 1 }).includes(">Tanda Tangan<"));
});

test("covers: sign-in wording and Book N on signin and table only", () => {
  const cover = (o) => svgText(render(putriYoga(), { pages: 1, ...o }).pages[0].html);
  for (const style of ["signin", "table"]) {
    if (style === "signin") assert.ok(cover({ style }).includes("Please sign in &amp; celebrate with us"));
    else assert.ok(cover({ style }).includes("Wishes &amp; prayers") && !cover({ style }).includes("Please sign in"), "table keeps the source tagline");
    assert.ok(cover({ style }).includes("Book 1"), style);
    assert.ok(cover({ style, book: 3 }).includes("Book 3"));
    assert.ok(!/Book \d/.test(cover({ style, book: 0 })));
  }
  for (const style of ["new", "prompts"]) {
    assert.ok(cover({ style }).includes("Wishes &amp; prayers") && !/Book \d/.test(cover({ style })), style);
  }
});

// Round 9: a card style's rows and columns stop where its cards still hold their rows; a gap the
// cards have no room for is narrowed, with a warning, and the option offers no more than fits.
test("card styles: rows, columns and gap are capped to what fits the page", async () => {
  const { optionsWithDefaults } = await import("./guest-book.js");
  const { optionMax } = await import("@/engine/options.js");
  assert.deepEqual([optionsWithDefaults({ style: "prompts", rows: 6, cols: 5 }).rows, optionsWithDefaults({ style: "prompts", rows: 6, cols: 5 }).cols], [2, 3]);
  // New and Minimalist: 4 columns and 3 rows, so every card keeps a ruled line to write on
  assert.deepEqual([optionsWithDefaults({ style: "new", rows: 6, cols: 5 }).rows, optionsWithDefaults({ style: "new", rows: 6, cols: 5 }).cols], [3, 4]);
  assert.equal(optionsWithDefaults({ style: "new", rows: 3, gap: 20 }).gap, 16);
  assert.equal(optionsWithDefaults({ style: "prompts" }).gap, 4);
  const wide = optionsWithDefaults({ style: "prompts", gap: 20 });
  assert.equal(wide.gap, 6);
  assert.equal(wide.narrowed, 6);
  const rows = piece.options.find((o) => o.key === "rows");
  assert.equal(optionMax(rows, piece.options, { style: "prompts" }), 2);
  assert.equal(optionMax(rows, piece.options, { style: "minimalist" }), 3);
  assert.equal(optionMax(piece.options.find((o) => o.key === "cols"), piece.options, { style: "new" }), 4);
  const out = piece.render({ project: putriYoga(), texts: resolveTexts(theme.texts, "id", {}), options: { style: "prompts", gap: 20, pages: 1 }, paper: { id: "a4-landscape", w: 297, h: 210 }, lang: "id", theme, assetUrl: (f) => f });
  assert.ok(out.warnings.some((w) => /^The gap between the cards is 6 mm/.test(w)), out.warnings.join("\n"));
});
