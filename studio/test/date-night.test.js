import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadThemes } from "../server/themes.js";
import { startServer } from "../server/http.js";
import { resolveTexts } from "../shared/project.js";
import { frame } from "../shared/page.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const themesDir = path.join(here, "..", "themes");
const { themes, errors } = await loadThemes(themesDir);
const theme = themes.find((t) => t.id === "sunflower");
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

let dataDir, srv;
before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-dn-"));
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {} });
});
after(async () => {
  await srv.close();
  await fs.rm(dataDir, { recursive: true, force: true });
});

test("parity: sign, labels and 2 sheets match date-night-cards.html", { timeout: 240000, skip: parityReady }, async () => {
  const id = await createProject(srv, putriYoga());
  const studio = await studioPdf(srv, id, { pieceId: "date-night", paper: "a4-landscape", options: { sheets: 2, sign: true, labels: true } });
  const reference = await referencePdf("date-night-cards.html", {
    setup: async (page) => {
      await page.fill("#pgs", "2");
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
    },
  });
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference);
  console.log(`date-night parity: worst ${(cmp.worst * 100).toFixed(3)}% over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [4, 4]);
  assert.ok(cmp.ink[3] > 0.02, "a card sheet looks blank");
  assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});
