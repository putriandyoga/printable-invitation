// Ported from studio/test/invitation-flat.test.js: every case that needs only the engine, with its
// assertions unchanged. The browser, export and parity cases are in test-print/invitation-flat.test.js.
import { test } from "vitest";
import assert from "node:assert/strict";
import { getTheme } from "@/themes/registry";
import { resolveTexts } from "@/engine/project.js";
import { frame } from "@/engine/page.js";
import { sampleProject as putriYoga } from "@/engine/fixtures.js";
import { clock } from "./invitation/parts.js";

const theme = getTheme("sunflower");
const errors = []; // the registry imports its themes statically: there are no load errors
const piece = theme && theme.pieces.find((p) => p.id === "invitation-flat");

function render(project, options = {}, paperId = "a4") {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  const paper = piece.papers.find((p) => p.id === paperId);
  return piece.render({ project, texts, options, paper, lang: project.lang, theme, assetUrl: (f) => `/photos/${f}` });
}
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|");
const ENGLISH_BANNED = ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut"];
const full = () => putriYoga({ nickname: "Kano-kano", islamic: true, bismillah: true, map: "putri-yoga-map.png" });

test("the flat invitation piece loads", () => {
  assert.deepEqual(errors, []);
  assert.ok(piece, "invitation-flat piece loaded");
  assert.ok(theme.pieces.some((p) => p.id === "invitation-flat"));
  assert.deepEqual(piece.papers, [{ id: "a4", w: 297, h: 210 }, { id: "f4", w: 330, h: 215 }, { id: "a5", w: 148, h: 210 }]);
  assert.deepEqual(piece.supports, { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] });
  const nick = piece.options.find((o) => o.key === "nicknameStyle");
  assert.equal(nick.type, "choice");
  assert.equal(nick.default, "sticky");
  assert.deepEqual(nick.choices.map((c) => c.value), ["sticky", "hand", "below", "inline", "hidden"]);
  assert.ok(nick.choices.every((c) => typeof c.label === "string" && c.label));
  const num = piece.options.find((o) => o.key === "guestLabelNumber");
  assert.equal(num.type, "text");
  assert.equal(num.default, "");
  for (const k of piece.textKeys) {
    assert.ok(k.startsWith("invitation."), k);
    assert.ok(k in theme.texts.id && k in theme.texts.en, `${k} in both languages`);
  }
  for (const k of ["invitation.kepada", "invitation.apology", "invitation.salam", "invitation.dengan", "invitation.closing", "invitation.timeOpen", "invitation.openingPlain"]) {
    assert.ok(piece.textKeys.includes(k), k);
  }
  assert.equal(theme.texts.id["invitation.timeOpen"], "{start} - Selesai");
  assert.equal(theme.texts.en["invitation.timeOpen"], "{start} until finish");
});

test("times read like the source: 07:00 AM", () => {
  assert.equal(clock("07.00"), "07:00 AM");
  assert.equal(clock("8:00"), "08:00 AM");
  assert.equal(clock("13.30"), "01:30 PM");
  assert.equal(clock("00.15"), "12:15 AM");
  assert.equal(clock(""), "");
});

test("A4 and F4: a front and a back sheet of two cards; A5: one card per page; backs flip on the short edge", () => {
  for (const [paper, w, h, cards] of [["a4", 297, 210, 2], ["f4", 330, 215, 2], ["a5", 148, 210, 1]]) {
    const out = render(full(), {}, paper);
    assert.equal(out.pages.length, 2, paper);
    const [front, back] = out.pages;
    for (const p of out.pages) assert.ok(p.w === w && p.h === h && typeof p.html === "string", paper);
    assert.equal((front.html.match(/class="panel front"/g) || []).length, cards, paper);
    assert.equal((back.html.match(/class="panel ann bk"/g) || []).length, cards, paper);
    assert.equal(back.duplex, "short");
    assert.equal(front.html.includes('class="cut"'), cards === 2, `${paper} cut line`);
  }
});

test("the Indonesian cards carry the source wording, the couple and the religious lines", () => {
  const [front, back] = render(full()).pages.map((p) => p.html);
  for (const s of ["The wedding of", ">PUTRI<", ">YOGA<", "Minggu, 17 Januari 2027", "Kepada Yth,", "Bapak/Ibu/Saudara/i",
    "Mohon maaf apabila ada kesalahan dalam penulisan nama/gelar."]) assert.ok(front.includes(s), `front: ${s}`);
  for (const s of ["Bismillahirrahmanirrahim", "Assalamualaikum Warrahmatullahi Wabarakatuh", "ridho Allah SWT",
    "Putri Nabella", "Muhammad Yoga Adha Pratama", '<span class="etitle">S.Kom</span>', "Kano-kano",
    'Putri Sulung dari <span class="nb">Bapak Samsi (Anci Bengkel)</span> <span class="nb">&amp; Ibu Rusinah</span>',
    "Putra Bungsu dari", "dengan", "Yang InsyaAllah dilaksanakan pada:", "Akad Nikah", "Resepsi", "07:00 AM", "08:00 AM - Selesai",
    "Wassalamualaikum Warrahmatullahi Wabarakatuh", "Lokasi", "Kediaman Keluarga Mempelai Wanita",
    "Turut Mengundang Keluarga Besar", "Bapak Samsudin dan Istri", '<img src="/photos/putri-yoga-map.png"']) {
    assert.ok(back.includes(s), `back: ${s}`);
  }
  assert.ok(back.includes('class="postit"'), "sticky note by default");
});

test("religious lines only when the project turns them on", () => {
  const back = render(putriYoga()).pages[1].html;
  for (const s of ["Bismillah", "Assalamualaikum", "Allah SWT", "InsyaAllah", "Wassalamualaikum"]) assert.ok(!back.includes(s), s);
  assert.ok(back.includes(theme.texts.id["invitation.openingPlain"]));
  const only = render(putriYoga({ bismillah: true })).pages[1].html;
  assert.ok(only.includes("Bismillahirrahmanirrahim") && !only.includes("Assalamualaikum"));
});

test("nickname styles", () => {
  const html = (style) => render(full(), { nicknameStyle: style }).pages[1].html;
  assert.ok(html("hand").includes('class="postit pos-hand">Kano-kano<'));
  assert.ok(html("hand").includes("nm-wrap hand-note"));
  assert.ok(html("below").includes('class="postit pos-below">biasa disapa “Kano-kano”<'));
  assert.ok(html("inline").includes("Putri Nabella (Kano-kano)"));
  assert.ok(!html("inline").includes("postit"));
  assert.ok(!html("hidden").includes("Kano-kano"));
  assert.ok(!render(putriYoga()).pages[1].html.includes("postit"), "no nickname: no note");
});

test("the guest label number prints when given", () => {
  assert.ok(render(full(), { guestLabelNumber: "17" }).pages[0].html.includes('<span class="gl-no">17</span>'));
  assert.ok(!render(full()).pages[0].html.includes("gl-no"));
});

test("resepsi only: no Akad anywhere, one time column", () => {
  const out = render(putriYoga({ resepsiOnly: true, islamic: true }));
  for (const p of out.pages) assert.ok(!/akad/i.test(p.html), "Akad on a resepsi-only card");
  const back = out.pages[1].html;
  const block = back.match(/<div class="times[^"]*">([\s\S]*?)<\/div><\/div>/)[0];
  assert.ok(block.startsWith('<div class="times one">'));
  assert.equal((block.match(/<span class="tm"/g) || []).length, 1);
  assert.ok(back.includes("08:00 AM - Selesai"));
});

test("no families: no families heading, the location stands alone", () => {
  const p = putriYoga({ map: "putri-yoga-map.png", project: { families: ["", "  "] } });
  const back = render(p).pages[1].html;
  assert.ok(!back.includes("Turut Mengundang"));
  assert.ok(!back.includes("tm-block"));
  assert.ok(back.includes('class="bk-bot solo"'));
  assert.ok(back.includes('data-max="4.4" data-min="3.6"'));
  const blanks = putriYoga({ project: { families: ["Bapak A", "", "Bapak B"] } });
  assert.equal((render(blanks).pages[1].html.match(/<li>/g) || []).length, 4, "blank lines are dropped (2 per card)");
});

test("no map and no QR: the location card shows the venue and address only", () => {
  const back = render(putriYoga()).pages[1].html;
  assert.ok(!back.includes("mapbox"));
  assert.ok(!back.includes("<img"));
  assert.ok(back.includes("Kediaman Keluarga Mempelai Wanita") && back.includes("Gang 99"));
  assert.ok(back.includes('class="pc-in nomap"'));
});

test("missing parents print no empty labels", () => {
  const p = putriYoga({ project: { couple: { groom: { father: "", mother: "" }, bride: { father: "", mother: "Rusinah" } } } });
  const back = render(p).pages[1].html;
  assert.ok(!back.includes("Putra Bungsu dari"), "no parents: no line");
  assert.ok(back.includes('Putri Sulung dari <span class="nb">Ibu Rusinah</span>'));
  assert.ok(!back.includes("Bapak  "));
});

test("an English project prints no Indonesian", () => {
  const out = render(putriYoga({ lang: "en", nickname: "Kano-kano", islamic: true, bismillah: true }));
  for (const p of out.pages) {
    const text = plain(p.html);
    for (const w of ENGLISH_BANNED) assert.ok(!text.includes(w), `"${w}" on an English page`);
  }
  assert.ok(out.pages[0].html.includes("Sunday, 17 January 2027"));
  assert.ok(out.pages[1].html.includes("08:00 AM until finish"));
  assert.ok(out.pages[1].html.includes("Location"));
});

test("names print as text, escaped", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "<b>x</b>", full: "<b>x</b>", nickname: "<i>n</i>" }, groom: { short: 'A & "B"', full: 'A & "B"' } }, families: ["<script>f</script>"] } });
  const out = render(p);
  for (const pg of out.pages) {
    assert.ok(!pg.html.includes("<b>x</b>") && !pg.html.includes("<script>") && !pg.html.includes("<i>n</i>"), "raw markup");
  }
  assert.ok(out.pages[0].html.includes("&lt;B&gt;X&lt;/B&gt;"));
  assert.ok(out.pages[0].html.includes("A &amp; &quot;B&quot;"));
  assert.ok(out.pages[1].html.includes("&lt;b&gt;x&lt;/b&gt;"));
  assert.ok(out.pages[1].html.includes("A &amp; &quot;B&quot;"));
  assert.ok(out.pages[1].html.includes("&lt;script&gt;f&lt;/script&gt;"));
});

test("framing with bleed keeps an HTML page", () => {
  const fr = frame(render(full()).pages[1], { bleed: true });
  assert.equal(fr.w, 313);
  assert.ok(fr.html.includes("inv ivf"));
});

test("with the white margin for home printers: one card centred on the sheet turned upright, with crop marks", () => {
  const opt = piece.options.find((o) => o.key === "homeMargin");
  assert.deepEqual([opt.type, opt.default, opt.label], ["bool", false, "Leave a white margin for home printers"]);
  const out = render(putriYoga(), { homeMargin: true });
  assert.deepEqual(out.pages.map((p) => [p.w, p.h, p.duplex]), [[210, 297, undefined], [210, 297, "long"]]);
  assert.match(out.pages[1].label, /long edge\), sheet turned to 210 × 297 mm$/);
  for (const p of out.pages) {
    assert.equal((p.html.match(/<div class="panel/g) || []).length, 1);
    assert.match(p.html, /--sw:210mm; --sh:297mm/);
    assert.match(p.html, /<g class="cut-marks"><path d="M/);
    assert.doesNotMatch(p.html, /<i class="cut">/);
  }
  const f4 = render(putriYoga(), { homeMargin: true }, "f4");
  assert.deepEqual(f4.pages.map((p) => [p.w, p.h]), [[215, 330], [215, 330]]);
  // an A5 page has no room: it prints as before and says so
  const a5 = render(putriYoga(), { homeMargin: true }, "a5");
  assert.deepEqual(a5.pages.map((p) => [p.w, p.h]), [[148, 210], [148, 210]]);
  assert.ok(a5.warnings.some((w) => /A5 page has no room/.test(w)));
  // off: two cards side by side on A4 landscape, as before
  assert.deepEqual(render(putriYoga()).pages.map((p) => [p.w, p.h, p.duplex]), [[297, 210, undefined], [297, 210, "short"]]);
});
