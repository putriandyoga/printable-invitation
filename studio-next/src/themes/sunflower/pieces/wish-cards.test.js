// Ported from studio/test/wish-cards.test.js: every case that needs only the engine, with its
// assertions unchanged. The browser, export and parity cases are in test-print/wish-cards.test.js.
import { test } from "vitest";
import assert from "node:assert/strict";
import { getTheme } from "@/themes/registry";
import { resolveTexts } from "@/engine/project.js";
import { frame } from "@/engine/page.js";
import { sampleProject as putriYoga } from "@/engine/fixtures.js";
import { shuffle } from "./wish-cards.js";

const theme = getTheme("sunflower");
const errors = []; // the registry imports its themes statically: there are no load errors
const piece = theme && theme.pieces.find((p) => p.id === "wish-cards");
const A4L = { id: "a4-landscape", w: 297, h: 210 };

// wish-cards.html's QUESTIONS, in its own order
const SOURCE = [
  "Siapa yang lebih sabar?", "Siapa yang lebih dulu minta maaf?", "Siapa yang lebih perhatian?", "Siapa yang lebih sering mengalah?",
  "Siapa yang lebih pandai mengatur uang?", "Siapa yang lebih rajin bangun pagi?", "Siapa yang lebih pandai memasak?",
  "Siapa yang lebih sering bikin tertawa?", "Siapa yang lebih suka jalan-jalan?", "Siapa yang lebih rapi?", "Siapa yang lebih tepat waktu?",
  "Siapa yang akan jadi koki di rumah?", "Siapa yang lebih rajin olahraga?", "Siapa yang lebih suka makanan pedas?",
  "Siapa yang lebih pandai menyetir?", "Siapa yang lebih suka menonton film?", "Siapa yang lebih suka minum kopi?", "Siapa yang lebih hemat?",
];
// the page's shuffle for seed 17012027, as indexes into SOURCE (run in the page's own code)
const ORDER = [13, 0, 14, 6, 8, 16, 2, 11, 4, 17, 9, 10, 3, 5, 7, 12, 1, 15];

function render(project, options = {}) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  return piece.render({ project, texts, options, paper: A4L, lang: project.lang, theme, assetUrl: (f) => f });
}
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|");
const questionsOn = (html) => [...html.matchAll(/<div class="row q"><span>([^<]*)<\/span>/g)].map((m) => m[1].replace(/&amp;/g, "&"));

test("the wish cards piece loads", () => {
  assert.deepEqual(errors, []);
  assert.ok(piece, "wish-cards piece loaded");
  assert.deepEqual(piece.papers, [A4L]);
  assert.deepEqual(piece.supports.langs, ["id", "en"]);
  assert.deepEqual(piece.options.map((o) => [o.key, o.type, o.default]), [["sheets", "number", 45], ["sign", "bool", true], ["homeMargin", "bool", false]]);
  assert.deepEqual(piece.textKeys, ["wishCards.signTitle", "wishCards.signText", "wishCards.signText2", "wishCards.questions", "wishCards.rows", "wishCards.who"]);
  assert.equal(theme.texts.id["wishCards.questions"].length, 18);
  assert.equal(theme.texts.en["wishCards.questions"].length, 18);
  assert.deepEqual(theme.texts.id["wishCards.who"], ["{bride}", "{groom}", "Dua-duanya"]);
});

test("46 pages by default, one HTML page per sheet; sign off and 2 sheets gives 2", () => {
  const all = render(putriYoga());
  assert.equal(all.pages.length, 46);
  for (const p of all.pages) assert.ok(typeof p.html === "string" && p.w === 297 && p.h === 210);
  assert.equal(render(putriYoga(), { sign: false, sheets: 2 }).pages.length, 2);
  assert.equal(render(putriYoga(), { sheets: 500 }).pages.length, 121, "sheets are capped at 120 (+ sign)");
  assert.equal(render(putriYoga(), { sheets: 0, sign: false }).pages.length, 1, "at least 1 sheet");
});

test("shuffle is the source page's LCG and leaves its input alone", () => {
  const list = SOURCE.slice();
  assert.deepEqual(shuffle(list, 17012027), ORDER.map((i) => SOURCE[i]));
  assert.deepEqual(list, SOURCE);
  assert.deepEqual(shuffle([], 5), []);
});

test("sheet 1 asks the questions in the source page's order for seed 17012027", () => {
  const out = render(putriYoga(), { sign: false, sheets: 5 });
  assert.deepEqual(questionsOn(out.pages[0].html), ORDER.slice(0, 4).map((i) => SOURCE[i]));
  assert.deepEqual(questionsOn(out.pages[1].html), ORDER.slice(4, 8).map((i) => SOURCE[i]));
  assert.deepEqual(questionsOn(out.pages[4].html), [ORDER[16], ORDER[17], ORDER[0], ORDER[1]].map((i) => SOURCE[i]), "wraps after 18");
});

test("the seed comes from the date: another date, another order", () => {
  const p = putriYoga();
  p.events = p.events.map((e) => ({ ...e, date: "2027-02-03" }));
  const other = questionsOn(render(p, { sign: false, sheets: 1 }).pages[0].html);
  assert.deepEqual(other, shuffle(SOURCE, 3022027).slice(0, 4));
  assert.notDeepEqual(other, ORDER.slice(0, 4).map((i) => SOURCE[i]));
});

test("the cards use the couple, the writing rows and the date", () => {
  const html = render(putriYoga(), { sheets: 1 }).pages[1].html;
  for (const s of ["Dari:", "Alamat:", "Ucapan &amp; Doa:", "Tips pernikahan:", "17 JANUARI 2027", "PUTRI", "YOGA", "<em>Putri</em>", "<em>Yoga</em>", "<em>Dua-duanya</em>"]) {
    assert.ok(html.includes(s), `missing ${s}`);
  }
  assert.equal((html.match(/class="wc"/g) || []).length, 4);
  const sign = render(putriYoga(), { sheets: 1 }).pages[0].html;
  for (const s of ["Leave a little wish", "Ambil satu kartu, tulis ucapan &amp; doa untuk kami,", "lalu masukkan ke dalam kotak. Terima kasih!", "17 JANUARY 2027"]) {
    assert.ok(sign.includes(s), `sign missing ${s}`);
  }
});

test("an English project prints no Indonesian", () => {
  const out = render(putriYoga({ lang: "en" }), { sheets: 3 });
  for (const p of out.pages) {
    const text = plain(p.html) + (p.html.match(/<text[^>]*>[^<]*(?:<tspan[^>]*>[^<]*<\/tspan>[^<]*)?<\/text>/g) || []).join(" ");
    for (const w of ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut", "Dua-duanya"]) {
      assert.ok(!text.includes(w), `"${w}" on an English page`);
    }
  }
  const sheet = out.pages[1].html;
  assert.ok(sheet.includes("From:") && sheet.includes("Both") && sheet.includes("17 JANUARY 2027"));
  assert.ok(out.pages[0].html.includes("Take a card"));
});

test("names print as text, escaped", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "<b>x</b>" }, groom: { short: 'A & "B"' } } } });
  for (const pg of render(p, { sheets: 1 }).pages) {
    assert.ok(!pg.html.includes("<b>x</b>"), "raw markup");
    assert.ok(pg.html.includes("&lt;B&gt;X&lt;/B&gt;"), "bride in the header, upper case");
  }
  const sheet = render(p, { sheets: 1 }).pages[1].html;
  assert.ok(sheet.includes("<em>&lt;b&gt;x&lt;/b&gt;</em>"));
  assert.ok(sheet.includes("<em>A &amp; &quot;B&quot;</em>"));
});

test("framing with bleed keeps an HTML page", () => {
  const fr = frame(render(putriYoga(), { sheets: 1 }).pages[1], { bleed: true });
  assert.equal(fr.w, 313);
  assert.ok(fr.html.includes("wc-page"));
});

test("no date: no date text and a warning", () => {
  const p = putriYoga();
  p.events = p.events.map((e) => ({ ...e, date: "" }));
  const out = render(p, { sheets: 1 });
  assert.ok(out.warnings.some((w) => /date/i.test(w)));
  assert.ok(!out.pages[1].html.includes("17 JAN"));
});

test("with the white margin for home printers: two cards on the sheet turned upright, inside the margin", () => {
  assert.equal(piece.options.find((o) => o.key === "sheets").label, "Sheets of cards (4 cards each, 2 with the white margin for home printers)");
  const out = render(putriYoga(), { homeMargin: true, sheets: 2 });
  assert.deepEqual(out.pages.map((p) => [p.w, p.h]), [[210, 297], [210, 297], [210, 297]]);
  assert.equal(out.pages[1].label, "Cards, sheet 1 of 2 (2 cards), sheet turned to 210 × 297 mm");
  const cards = [...out.pages[1].html.matchAll(/<div class="wc" style="left:([\d.]+)mm;top:([\d.]+)mm">/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.deepEqual(cards, [[30.75, 43.5], [30.75, 148.5]]);
  // the table sign: a quarter turn, scaled inside the margin
  assert.match(out.pages[0].html, /data-sign="1"[^>]*transform:translate\([\d.]+mm, [\d.]+mm\) rotate\(90deg\) scale\(0\.95\)/);
  // without it, the source's four cards on A4 landscape
  assert.equal(render(putriYoga(), { sheets: 1 }).pages[1].label, "Cards, sheet 1 of 1 (4 cards)");
});
