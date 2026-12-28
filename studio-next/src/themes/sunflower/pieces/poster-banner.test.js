// Ported from studio/test/poster-banner.test.js: every case that needs only the engine, with its
// assertions unchanged. The browser, export and parity cases are in test-print/poster-banner.test.js.
import { test } from "vitest";
import assert from "node:assert/strict";
import { getTheme } from "@/themes/registry";
import { resolveTexts } from "@/engine/project.js";
import { frame } from "@/engine/page.js";
import { sampleProject as putriYoga } from "@/engine/fixtures.js";

const theme = getTheme("sunflower");
const errors = []; // the registry imports its themes statically: there are no load errors
const poster = theme && theme.pieces.find((p) => p.id === "voting-poster");
const banner = theme && theme.pieces.find((p) => p.id === "welcome-banner");
function render(piece, project, options = {}, paperId) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  const paper = typeof piece.paperFor === "function" ? piece.paperFor(options) : piece.papers.find((p) => p.id === (paperId || piece.defaultPaper));
  return piece.render({ project, texts, options, paper, lang: project.lang, theme, assetUrl: (f) => f });
}
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|");
const svgText = (html) => (html.match(/<text[^>]*>[\s\S]*?<\/text>/g) || []).map((s) => s.replace(/<[^>]+>/g, " ")).join(" ");
const ENGLISH_BANNED = ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut", "Bapak", "Ibu "];

test("the poster and banner load", () => {
  assert.deepEqual(errors, []);
  assert.ok(poster && banner);
  assert.deepEqual(poster.papers, [{ id: "a4", w: 210, h: 297 }, { id: "a3", w: 297, h: 420 }, { id: "a2", w: 420, h: 594 }]);
  assert.equal(poster.defaultPaper, "a3");
  assert.deepEqual(poster.textKeys, ["votingPoster.title", "votingPoster.subtitle", "votingPoster.questions", "votingPoster.columns"]);
  assert.equal(theme.texts.id["votingPoster.questions"].length, 6);
  assert.deepEqual(theme.texts.id["votingPoster.columns"], ["{bride}", "{groom}"]);
  assert.equal(banner.bleed, "own");
  assert.deepEqual(banner.options.map((o) => [o.key, o.default]), [["widthCm", 75], ["heightCm", 100], ["bleedMm", 5]]);
  assert.deepEqual(banner.textKeys.slice(0, 3), ["banner.greeting", "banner.families", "banner.relations"]);
  assert.deepEqual(banner.papers.map((p) => p.id), ["banner"]);
  assert.equal(typeof banner.paperFor, "function");
});

test("poster pages are 210 x 297, 297 x 420 and 420 x 594", () => {
  for (const [id, w, h] of [["a4", 210, 297], ["a3", 297, 420], ["a2", 420, 594]]) {
    const out = render(poster, putriYoga(), {}, id);
    assert.equal(out.pages.length, 1);
    assert.deepEqual([out.pages[0].w, out.pages[0].h], [w, h], id);
    assert.ok(out.pages[0].html.includes(`width:${w}mm; height:${h}mm`));
  }
});

test("poster content: title, questions, columns, couple and date", () => {
  const html = render(poster, putriYoga()).pages[0].html;
  for (const s of ["Siapa yang lebih…?", "Tempel satu stiker di jawabanmu untuk setiap pertanyaan", "sabar?", "dulu minta maaf?", "pandai memasak?", "sering bikin tertawa?", "tepat waktu?", "hemat?", ">PUTRI<", ">YOGA<", "PUTRI <tspan", "17 JANUARI 2027"]) {
    assert.ok(html.includes(s), `missing ${s}`);
  }
  assert.equal((html.match(/class="ql"/g) || []).length, 6);
  assert.equal((html.match(/stroke-dasharray="1.2 .9"/g) || []).length, 12);
});

test("poster takes 4 to 8 questions from the texts and warns on none", () => {
  const p = putriYoga({ project: { texts: { "votingPoster.questions": ["a?", "b?", "c?", "d?", "e?", "f?", "g?", "h?", "i?", ""] } } });
  assert.equal((render(poster, p).pages[0].html.match(/class="ql"/g) || []).length, 8);
  const none = render(poster, putriYoga({ project: { texts: { "votingPoster.questions": [] } } }));
  assert.ok(none.warnings.some((w) => /question/i.test(w)));
});

test("banner is 75 x 100 cm with 5 mm bleed: a 760 x 1010 mm page", () => {
  const out = render(banner, putriYoga());
  assert.deepEqual([out.pages[0].w, out.pages[0].h], [760, 1010]);
  assert.ok(out.pages[0].html.includes("width:760mm; height:1010mm"));
  assert.ok(out.pages[0].html.includes("scale(1.18859)"), "k = min(750/631, 1000/841)");
});

test("paperFor sizes the page from the options; renderInto's paper is that page", () => {
  assert.deepEqual(banner.paperFor({}), { id: "banner", w: 760, h: 1010 });
  assert.deepEqual(banner.paperFor({ widthCm: 60, heightCm: 90, bleedMm: 3 }), { id: "banner", w: 606, h: 906 });
  assert.deepEqual(banner.paperFor({ widthCm: "x", heightCm: 1000, bleedMm: -4 }), { id: "banner", w: 750, h: 3000 });
  const out = render(banner, putriYoga(), { widthCm: 60, heightCm: 90, bleedMm: 3 });
  assert.deepEqual([out.pages[0].w, out.pages[0].h], [606, 906]);
  assert.ok(out.pages[0].html.includes("width:606mm; height:906mm"));
});

test("banner parents: Bapak and Ibu, blank parts left out", () => {
  const html = render(banner, putriYoga()).pages[0].html;
  for (const s of ["Putri Sulung dari<br>Bapak Samsi (Anci Bengkel) dan Ibu Rusinah", "Putra Bungsu dari<br>Bapak Priyo Gunawan dan Ibu Nani Elliawati", "Selamat Datang", "Para Tamu Undangan Pernikahan", "17 JANUARI 2027", ">PUTRI<", ">YOGA<"]) {
    assert.ok(html.includes(s), `missing ${s}`);
  }
  const noMother = render(banner, putriYoga({ project: { couple: { bride: { father: "Samsi", mother: "" } } } })).pages[0].html;
  assert.ok(noMother.includes("Putri Sulung dari<br>Bapak Samsi<"), "father only");
  assert.ok(!noMother.includes("Bapak Samsi dan"), "no dangling dan");
  const noFather = render(banner, putriYoga({ project: { couple: { bride: { father: "  ", mother: "Rusinah" } } } })).pages[0].html;
  assert.ok(noFather.includes("<br>Ibu Rusinah<"));
  assert.ok(!noFather.includes("Bapak  "));
  const none = render(banner, putriYoga({ project: { couple: { bride: { father: "", mother: "", relation: "" } } } })).pages[0].html;
  assert.ok(none.includes('<span data-max="510"></span>'));
});

test("banner keeps its own darker sunflower colours", () => {
  const html = render(banner, putriYoga()).pages[0].html;
  assert.ok(html.includes("#D9A441") && html.includes("#F6C945"));
  assert.ok(!html.includes("#F4B731") && !html.includes("#FFDB3D"));
  const p = render(poster, putriYoga()).pages[0].html;
  assert.ok(p.includes("#F4B731") && p.includes("#FFDB3D"));
});

test("English prints no Indonesian", () => {
  const en = putriYoga({ lang: "en" });
  const pHtml = render(poster, en).pages[0].html;
  const bHtml = render(banner, en).pages[0].html;
  for (const html of [pHtml, bHtml]) {
    const text = plain(html) + svgText(html);
    for (const w of ENGLISH_BANNED) assert.ok(!text.includes(w), `"${w}" on an English page`);
  }
  assert.ok(pHtml.includes("Who is more…?") && pHtml.includes("17 JANUARY 2027"));
  assert.ok(bHtml.includes("Welcome") && bHtml.includes("Eldest") === false);
  assert.ok(bHtml.includes("Putri Sulung of<br>Mr. Samsi (Anci Bengkel) and Mrs. Rusinah"));
  assert.ok(bHtml.includes("17 JANUARY 2027"));
});

test("names and parents print as text, escaped", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "<b>x</b>", father: "<i>F</i>" }, groom: { short: 'A & "B"', mother: "M&M" } } } });
  for (const html of [render(poster, p).pages[0].html, render(banner, p).pages[0].html]) {
    assert.ok(!html.includes("<b>x</b>") && !html.includes("<i>F</i>"), "raw markup");
    assert.ok(html.includes("&lt;B&gt;X&lt;/B&gt;"), "bride");
    assert.ok(html.includes("A &amp; &quot;B&quot;"), "groom");
  }
  const b = render(banner, p).pages[0].html;
  assert.ok(b.includes("Bapak &lt;i&gt;F&lt;/i&gt;") && b.includes("Ibu M&amp;M"));
});

test("framing: the poster takes the studio bleed, the banner has its own", () => {
  const pg = render(poster, putriYoga()).pages[0];
  assert.equal(frame(pg, { bleed: true }).w, 313);
  assert.equal(poster.bleed, true);
  assert.equal(banner.bleed, "own");
});

test("no date: warnings and no date text", () => {
  const p = putriYoga();
  p.events = p.events.map((e) => ({ ...e, date: "" }));
  for (const piece of [poster, banner]) {
    const out = render(piece, p);
    assert.ok(out.warnings.some((w) => /date/i.test(w)), piece.id);
    assert.ok(!out.pages[0].html.includes("JANUARI"));
  }
});
