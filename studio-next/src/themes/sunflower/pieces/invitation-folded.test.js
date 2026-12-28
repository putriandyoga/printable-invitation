// Ported from studio/test/invitation-folded.test.js: every case that needs only the engine, with its
// assertions unchanged. The browser, export and parity cases are in test-print/invitation-folded.test.js.
import { test } from "vitest";
import assert from "node:assert/strict";
import { getTheme } from "@/themes/registry";
import { resolveTexts } from "@/engine/project.js";
import { frame } from "@/engine/page.js";
import { sampleProject as putriYoga } from "@/engine/fixtures.js";

const theme = getTheme("sunflower");
const errors = []; // the registry imports its themes statically: there are no load errors
const piece = theme && theme.pieces.find((p) => p.id === "invitation-folded");

function render(project, options = {}) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  return piece.render({ project, texts, options, paper: piece.papers[0], lang: project.lang, theme, assetUrl: (f) => `/photos/${f}` });
}
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|");
const ENGLISH_BANNED = ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut"];
// The page's own data (inventory 2.3): no nickname, the map and the QR on the venue.
const full = () => putriYoga({ nickname: "", islamic: true, bismillah: true, map: "putri-yoga-map-v1.png", qr: "location.png" });

test("the folded invitation piece loads", () => {
  assert.deepEqual(errors, []);
  assert.ok(piece, "invitation-folded piece loaded");
  assert.deepEqual(piece.papers, [{ id: "a4", w: 297, h: 210 }]);
  assert.deepEqual(piece.supports, { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] });
  const opt = (k) => piece.options.find((o) => o.key === k);
  assert.equal(opt("backCover").type, "choice");
  assert.equal(opt("backCover").default, "minimalist");
  assert.deepEqual(opt("backCover").choices.map((c) => c.value), ["minimalist", "quote"]);
  assert.ok(opt("backCover").choices.every((c) => typeof c.label === "string" && c.label));
  assert.equal(opt("quote").type, "text");
  assert.equal(opt("quote").default, "You are my sunshine, my only sunshine.");
  assert.equal(opt("swapOutside").type, "bool");
  assert.equal(opt("swapOutside").default, false);
  assert.equal(opt("nicknameStyle").default, "sticky");
  assert.deepEqual(opt("nicknameStyle").choices.map((c) => c.value), ["sticky", "hand", "below", "inline", "hidden"]);
  assert.equal(opt("guestLabelNumber").type, "text");
  for (const k of piece.textKeys) assert.ok(k in theme.texts.id && k in theme.texts.en, `${k} in both languages`);
  for (const k of ["invitation.qrCaption", "invitation.qrPlaceholder", "invitation.families", "invitation.closing"]) assert.ok(piece.textKeys.includes(k), k);
});

test("one A4 landscape sheet each side: outside, then inside flipping on the short edge", () => {
  const out = render(full());
  assert.equal(out.pages.length, 2);
  const [outside, inside] = out.pages;
  for (const p of out.pages) assert.ok(p.w === 297 && p.h === 210 && typeof p.html === "string");
  assert.ok(!outside.duplex);
  assert.equal(inside.duplex, "short");
  assert.ok(outside.html.includes('class="panel back with-families"') && outside.html.includes('class="panel front"'));
  assert.ok(inside.html.includes('class="panel ann"') && inside.html.includes('class="panel fam without-families"'));
  assert.ok(outside.html.indexOf("panel back") < outside.html.indexOf("panel front"), "back cover on the left");
  assert.ok(!outside.html.includes('class="cut"'));
});

test("the Indonesian invitation carries the source wording, the couple, the map and the QR", () => {
  const [outside, inside] = render(full()).pages.map((p) => p.html);
  for (const s of ["The wedding of", ">PUTRI<", ">YOGA<", "Minggu, 17 Januari 2027", "Kepada Yth,", "Bapak/Ibu/Saudara/i",
    "Mohon maaf apabila ada kesalahan dalam penulisan nama/gelar.", 'P <span class="amp">&amp;</span> Y', "17 · 01 · 2027",
    "Turut Mengundang Keluarga Besar", "Bapak H. Juni Mada (Alm) dan Hj. Juminah (Alm)"]) assert.ok(outside.includes(s), `outside: ${s}`);
  for (const s of ["Bismillahirrahmanirrahim", "Assalamualaikum Warrahmatullahi Wabarakatuh", "ridho Allah SWT",
    "Putri Nabella", "Muhammad Yoga Adha Pratama", '<span class="etitle">S.Kom</span>',
    'Putri Sulung dari <span class="nb">Bapak Samsi (Anci Bengkel)</span> <span class="nb">&amp; Ibu Rusinah</span>',
    "Yang InsyaAllah dilaksanakan pada:", "Akad Nikah", "Resepsi", "07:00 AM", "08:00 AM - Selesai", "Lokasi",
    "Kediaman Keluarga Mempelai Wanita", "Gang 99", "Scan untuk petunjuk arah", "Merupakan kehormatan",
    "Wassalamualaikum Warrahmatullahi Wabarakatuh", '<img src="/photos/putri-yoga-map-v1.png"', '<img src="/photos/location.png"']) {
    assert.ok(inside.includes(s), `inside: ${s}`);
  }
  assert.ok(!inside.includes("Turut Mengundang"), "the families print on the back cover only");
  assert.ok(!inside.includes("postit"), "no nickname: no note");
});

test("no QR image: the page's placeholder box", () => {
  const inside = render(putriYoga({ map: "putri-yoga-map-v1.png" })).pages[1].html;
  assert.ok(inside.includes('<div class="qr-ph" style="width:100%;height:100%">Insert<br>location<br>QR code<br>here</div>'));
  assert.ok(!inside.includes('alt="Location QR code"'));
});

test("religious lines only when the project turns them on", () => {
  const inside = render(putriYoga()).pages[1].html;
  for (const s of ["Bismillah", "Assalamualaikum", "Allah SWT", "InsyaAllah", "Wassalamualaikum"]) assert.ok(!inside.includes(s), s);
  assert.ok(inside.includes(theme.texts.id["invitation.openingPlain"]));
});

test("swapOutside puts the front cover on the left and the back cover on the right", () => {
  const html = render(full(), { swapOutside: true }).pages[0].html;
  assert.ok(html.indexOf('class="panel front"') < html.indexOf('class="panel back'), "front cover first");
  const inside = render(full(), { swapOutside: true }).pages[1].html;
  assert.equal(inside, render(full()).pages[1].html, "the inside does not change");
});

test("backCover: minimalist initials by default, the quote card when chosen", () => {
  const min = render(full()).pages[0].html;
  assert.ok(min.includes('class="bc-min"') && !min.includes("bc-quote"));
  const q = render(full(), { backCover: "quote" }).pages[0].html;
  assert.ok(q.includes('class="bc-quote"') && !q.includes("bc-min"));
  assert.ok(q.includes('<span class="qtext">You are my sunshine, my only sunshine.</span>'));
  assert.ok(q.includes('<symbol id="sprig"'), "the quote's sprigs have their symbol");
  const own = render(full(), { backCover: "quote", quote: "Two hearts, <one> forever." }).pages[0].html;
  assert.ok(own.includes('<span class="qtext">Two hearts, &lt;one&gt; forever.</span>'));
});

test("the guest label number and the nickname styles", () => {
  assert.ok(render(full(), { guestLabelNumber: "103" }).pages[0].html.includes('<span class="gl-no">103</span>'));
  const nick = putriYoga({ nickname: "Kano-kano" });
  assert.ok(render(nick).pages[1].html.includes('class="postit">Kano-kano<'));
  assert.ok(render(nick, { nicknameStyle: "hand" }).pages[1].html.includes('class="postit pos-hand">Kano-kano<'));
  assert.ok(!render(nick, { nicknameStyle: "hidden" }).pages[1].html.includes("Kano-kano"));
});

test("resepsi only: no Akad anywhere, one time column", () => {
  const out = render(putriYoga({ resepsiOnly: true, islamic: true }));
  for (const p of out.pages) assert.ok(!/akad/i.test(p.html), "Akad on a resepsi-only invitation");
  const inside = out.pages[1].html;
  const block = inside.match(/<div class="times[^"]*">([\s\S]*?)<\/div><\/div>/)[0];
  assert.ok(block.startsWith('<div class="times one">'));
  assert.equal((block.match(/<span class="tm"/g) || []).length, 1);
  assert.ok(inside.includes("08:00 AM - Selesai"));
});

test("no families: the back cover shows only the initials", () => {
  const outside = render(putriYoga({ project: { families: ["", "  "] } })).pages[0].html;
  assert.ok(!outside.includes("Turut Mengundang"));
  assert.ok(!outside.includes("tm-block"));
  assert.ok(outside.includes('class="panel back"'));
  const blanks = render(putriYoga({ project: { families: ["Bapak A", "", "Bapak B"] } })).pages[0].html;
  assert.equal((blanks.match(/<li>/g) || []).length, 2, "blank lines are dropped");
});

test("no map: the location card keeps the venue, the address and the QR", () => {
  const inside = render(putriYoga({ qr: "location.png" })).pages[1].html;
  assert.ok(!inside.includes("mapbox"));
  assert.ok(inside.includes('class="pc-in nomap"'));
  assert.ok(inside.includes("Kediaman Keluarga Mempelai Wanita") && inside.includes("Gang 99") && inside.includes("/photos/location.png"));
});

test("missing date: a warning", () => {
  const p = putriYoga();
  p.events = p.events.map((e) => ({ ...e, date: "" }));
  const out = render(p);
  assert.ok(out.warnings.some((w) => /date/i.test(w)));
  assert.ok(!out.pages[0].html.includes('class="bc-date"'), "no empty date in the ring");
});

test("an English project prints no Indonesian", () => {
  const out = render(putriYoga({ lang: "en", nickname: "Kano-kano", islamic: true, bismillah: true }));
  for (const p of out.pages) {
    const text = plain(p.html);
    for (const w of ENGLISH_BANNED) assert.ok(!text.includes(w), `"${w}" on an English page`);
  }
  assert.ok(out.pages[0].html.includes("Sunday, 17 January 2027"));
  assert.ok(out.pages[1].html.includes("08:00 AM until finish"));
  assert.ok(out.pages[1].html.includes("Scan for directions"));
  assert.ok(out.pages[0].html.includes("Also inviting, our families"));
});

test("names print as text, escaped", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "<b>x</b>", full: "<b>x</b>", nickname: "<i>n</i>" }, groom: { short: 'A & "B"', full: 'A & "B"' } }, families: ["<script>f</script>"] } });
  p.events = p.events.map((e) => ({ ...e, venue: "<u>v</u>", qr: '"><x' }));
  const out = render(p);
  for (const pg of out.pages) {
    assert.ok(!pg.html.includes("<b>x</b>") && !pg.html.includes("<script>") && !pg.html.includes("<i>n</i>") && !pg.html.includes("<u>v</u>") && !pg.html.includes('"><x'), "raw markup");
  }
  assert.ok(out.pages[0].html.includes("&lt;B&gt;X&lt;/B&gt;"));
  assert.ok(out.pages[0].html.includes("A &amp; &quot;B&quot;"));
  assert.ok(out.pages[0].html.includes("&lt;script&gt;f&lt;/script&gt;"));
  assert.ok(out.pages[1].html.includes("&lt;b&gt;x&lt;/b&gt;"));
  assert.ok(out.pages[1].html.includes("A &amp; &quot;B&quot;"));
  assert.ok(out.pages[1].html.includes("&lt;u&gt;v&lt;/u&gt;"));
});

test("framing with bleed keeps an HTML page", () => {
  const fr = frame(render(full()).pages[1], { bleed: true });
  assert.ok(fr.html.includes("inv ivv"));
});
