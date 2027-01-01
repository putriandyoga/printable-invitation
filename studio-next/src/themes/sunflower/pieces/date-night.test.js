// Ported from studio/test/date-night.test.js: every case that needs only the engine, with its
// assertions unchanged. The browser, export and parity cases are in test-print/date-night.test.js.
import { test } from "vitest";
import assert from "node:assert/strict";
import { getTheme } from "@/themes/registry";
import { resolveTexts } from "@/engine/project.js";
import { frame } from "@/engine/page.js";
import { sampleProject as putriYoga } from "@/engine/fixtures.js";

const theme = getTheme("sunflower");
const errors = []; // the registry imports its themes statically: there are no load errors
const piece = theme && theme.pieces.find((p) => p.id === "date-night");
const A4L = { id: "a4-landscape", w: 297, h: 210 };

function render(project, options = {}) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  return piece.render({ project, texts, options, paper: A4L, lang: project.lang, theme, assetUrl: (f) => f });
}
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|");
const svgText = (html) => (html.match(/<text[^>]*>[^<]*(?:<tspan[^>]*>[^<]*<\/tspan>[^<]*)?<\/text>/g) || []).join(" ");

test("the date night piece loads", () => {
  assert.deepEqual(errors, []);
  assert.ok(piece, "date-night piece loaded");
  assert.deepEqual(piece.papers, [A4L]);
  assert.deepEqual(piece.supports.langs, ["id", "en"]);
  assert.deepEqual(piece.options.map((o) => [o.key, o.type, o.default]), [["sheets", "number", 20], ["sign", "bool", true], ["labels", "bool", true]]);
  assert.equal(theme.texts.id["dateNight.signLines"].length, 3);
  assert.equal(theme.texts.en["dateNight.examples"].length, 2);
  assert.equal(theme.texts.id["dateNight.cardTitle"], "Untuk {bride} & {groom}");
});

test("22 pages by default: sign, labels, 20 sheets; options switch parts off and clamp", () => {
  const all = render(putriYoga());
  assert.equal(all.pages.length, 22);
  for (const p of all.pages) assert.ok(typeof p.html === "string" && p.w === 297 && p.h === 210);
  assert.equal(render(putriYoga(), { sign: false, labels: false, sheets: 2 }).pages.length, 2);
  assert.equal(render(putriYoga(), { labels: false, sheets: 3 }).pages.length, 4);
  assert.equal(render(putriYoga(), { sheets: 500 }).pages.length, 122);
  assert.equal(render(putriYoga(), { sheets: 0, sign: false, labels: false }).pages.length, 1);
});

test("the sign, the labels and a card sheet carry the couple and the wording", () => {
  const out = render(putriYoga(), { sheets: 1 });
  const sign = out.pages[0].html;
  for (const s of ["Toples Ucapan, Nasihat &amp; Ide Kencan", "Tulis ucapan &amp; doa, lalu pilih", "Contoh ide kencan: makan bakso di pinggir jalan · piknik di taman", "PUTRI", "YOGA", "17 JANUARI 2027"]) {
    assert.ok(sign.includes(s), `sign missing ${s}`);
  }
  const labels = out.pages[1].html;
  assert.equal((labels.match(/Ucapan &amp; Nasihat/g) || []).length, 4);
  assert.equal((labels.match(/buka satu setiap bulan/g) || []).length, 4);
  assert.equal((labels.match(/17 · 01 · 2027/g) || []).length, 4);
  const sheet = out.pages[2].html;
  assert.equal((sheet.match(/class="dc"/g) || []).length, 9);
  assert.equal((sheet.match(/Untuk Putri &amp; Yoga/g) || []).length, 9, "one title per card");
});

test("a card has its writing rows", () => {
  const sheet = render(putriYoga(), { sheets: 1 }).pages[2].html;
  for (const s of ["Ucapan &amp; Doa:", "<em>Ide kencan</em>", "<em>Nasihat pernikahan</em>", "Dari:", "dibuka: ___ / ___ / ______"]) {
    assert.ok(sheet.includes(s), `missing ${s}`);
  }
});

test("an English project prints no Indonesian", () => {
  const out = render(putriYoga({ lang: "en" }), { sheets: 1 });
  for (const p of out.pages) {
    const text = plain(p.html) + svgText(p.html);
    for (const w of ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut", "Toples", "kencan", "Nasihat", "Untuk", "dibuka"]) {
      assert.ok(!text.includes(w), `"${w}" on an English page`);
    }
  }
  assert.ok(out.pages[0].html.includes("17 JANUARY 2027"));
  assert.ok(out.pages[2].html.includes("For Putri &amp; Yoga") && out.pages[2].html.includes("From:"));
});

test("names print as text, escaped", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "<b>x</b>" }, groom: { short: 'A & "B"' } } } });
  for (const pg of render(p, { sheets: 1 }).pages) {
    assert.ok(!pg.html.includes("<b>x</b>"), "raw markup");
  }
  const out = render(p, { sheets: 1 });
  assert.ok(out.pages[0].html.includes("&lt;B&gt;X&lt;/B&gt;"));
  assert.ok(out.pages[1].html.includes("&lt;B&gt;X&lt;/B&gt;"));
  assert.ok(out.pages[2].html.includes("Untuk &lt;b&gt;x&lt;/b&gt; &amp; A &amp; &quot;B&quot;"));
});

test("framing with bleed keeps an HTML page", () => {
  const fr = frame(render(putriYoga(), { sheets: 1 }).pages[2], { bleed: true });
  assert.equal(fr.w, 313);
  assert.ok(fr.html.includes("dn-page"));
});

test("no date: no date text and a warning", () => {
  const p = putriYoga();
  p.events = p.events.map((e) => ({ ...e, date: "" }));
  const out = render(p, { sheets: 1 });
  assert.ok(out.warnings.some((w) => /date/i.test(w)));
  assert.ok(!out.pages[0].html.includes("JANUARI") && !out.pages[1].html.includes("2027"));
});

// Round 9: the longest couple's names on the jar label break at the "&" (a fourth line), not
// inside a name; names that break well on three lines keep them.
test("jar label: long names break at the &, on up to four lines", async () => {
  const { labelNames } = await import("./date-night.js");
  const { LONG_GROOM, LONG_BRIDE, LONGER_BRIDE } = await import("@/engine/fixtures.js");
  const AND = "\uE000";
  const up = (s) => s.toUpperCase();
  for (const bride of [LONG_BRIDE, LONGER_BRIDE]) {
    const lay = labelNames({ BRIDE: up(bride), GROOM: up(LONG_GROOM) });
    const at = lay.lines.findIndex((l) => l.includes(AND));
    assert.ok(at > 0, JSON.stringify(lay.lines));
    assert.ok(lay.lines[at].trim().startsWith(AND), `the line with the & starts with it: ${JSON.stringify(lay.lines)}`);
    assert.ok(lay.lines.length <= 4 && lay.size >= (7 * 25.4) / 72 - 1e-9, JSON.stringify(lay));
  }
  assert.equal(labelNames({ BRIDE: up(LONG_BRIDE), GROOM: up(LONG_GROOM) }).lines.length, 3);
  assert.equal(labelNames({ BRIDE: up(LONGER_BRIDE), GROOM: up(LONG_GROOM) }).lines.length, 4);
  // at the floor the size rounds up to 2.47 mm, never down to 2.46 (under 7 pt)
  for (const [b, g] of [["Bartholomeus Siti Aryasatya Alfarizi", "Dewi Nur Fauzan Wicaksono"], [LONGER_BRIDE, "Muhammad Yoga Adha Pratama Wicaksono Saputra"]]) {
    const lay = labelNames({ BRIDE: up(b), GROOM: up(g) });
    assert.ok(lay.size >= (7 * 25.4) / 72, `${b}: ${lay.size}`);
  }
});
