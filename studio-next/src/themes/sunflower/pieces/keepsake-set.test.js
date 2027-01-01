// Ported from studio/test/keepsake-set.test.js, every case with its assertions unchanged (all of
// them need only the engine).
import { test } from "vitest";
import assert from "node:assert/strict";
import { getTheme } from "@/themes/registry";
import { defaultProject, resolveTexts } from "@/engine/project.js";

const theme = getTheme("sunflower");
const errors = []; // the registry imports its themes statically: there are no load errors
const piece = theme && theme.pieces.find((p) => p.id === "keepsake-set");
const F4 = { id: "f4", w: 215, h: 330 };

const VENUE = "Kediaman Keluarga Mempelai Wanita";
const ADDRESS = "Jl. A. Yani KM 14.400, Gang 99, samping DHL Express";
const MAP = ["Jl. A. Yani", "KM 14.400", "Gang 99", "DHL Express"];
const SAMPLE_WARNINGS = [
  "Order of the day still shows the sample schedule",
  "Menu still shows the sample menu",
  "Our love story still shows the sample story",
];
function putriYoga(types = ["akad", "resepsi"]) {
  const p = defaultProject({ themeId: "sunflower", lang: "en", bride: "Putri", groom: "Yoga" });
  const all = {
    akad: { id: "akad", type: "akad", name: "Akad nikah", date: "2027-01-17", start: "07.00", end: "", venue: VENUE, address: ADDRESS, mapUrl: "", qr: "" },
    resepsi: { id: "resepsi", type: "resepsi", name: "Resepsi", date: "2027-01-17", start: "08.00", end: "", venue: VENUE, address: ADDRESS, mapUrl: "", qr: "" },
  };
  p.events = types.map((t) => all[t]);
  p.rsvpBy = "2027-01-03";
  p.texts = { venueMap: [...MAP] };
  return p;
}
function render(project, options = {}, paper = F4) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  return piece.render({ project, texts, options, paper, lang: project.lang, theme, assetUrl: (f) => `/files/x/photos/${f}` });
}
const onlyCounts = (keep) => Object.fromEntries(piece.options.find((o) => o.key === "counts").items.map((it) => [it.key, keep[it.key] || 0]));

test("loadThemes loads sunflower without errors", () => {
  assert.deepEqual(errors, []);
  assert.ok(theme, "sunflower theme loaded");
  assert.equal(theme.name, "Sunflower Romance");
  assert.equal(theme.fontsHref, "/themes/sunflower/fonts.css"); // the old theme.json "fonts"
  assert.deepEqual(theme.stocks, [
    { id: "ivory", label: "White card", color: "#FFFFFF" },
    { id: "mahogany", label: "Mahogany card", color: "#542B2B" },
  ]);
  assert.ok(piece, "keepsake-set piece loaded");
  assert.deepEqual(piece.supports, { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] });
  assert.deepEqual(piece.papers.map((p) => p.id), ["a4", "f4", "a3"]);
  assert.equal(piece.bleed, false);
  for (const k of ["schedule", "menu", "promises", "quote", "loveStory"]) assert.ok(theme.texts.en[k], `texts.en.${k}`);
  assert.deepEqual(theme.texts.en.venueMap, []);
  assert.ok(piece.textKeys.includes("venueMap"));
});

test("options: counts as in the print page, gap, rotate, cut, margin", () => {
  const byKey = Object.fromEntries(piece.options.map((o) => [o.key, o]));
  assert.equal(byKey.counts.type, "counts");
  const items = byKey.counts.items;
  assert.equal(items.length, 24);
  const fav = items.find((i) => i.key === "favorTag");
  assert.equal(fav.default, 4);
  assert.equal(items.find((i) => i.key === "sticker").default, 20);
  assert.equal(items.find((i) => i.key === "hisBook").kind, "duplex");
  assert.equal(items.find((i) => i.key === "liner").kind, "full");
  assert.equal(items.find((i) => i.key === "invitation").group, "Main stationery");
  assert.deepEqual(byKey.gap.choices, [2, 4, 8]);
  assert.equal(byKey.gap.default, 4);
  assert.equal(byKey.rotate.default, false);
  assert.equal(byKey.cut.default, true);
  assert.equal(byKey.margin.default, true);
});

test("render: Putri & Yoga on F4 gives 9 sheets with the booklet duplex at 7 and 8", () => {
  const out = render(putriYoga());
  assert.equal(out.pages.length, 9);
  for (const pg of out.pages) {
    assert.equal(pg.w, 215);
    assert.equal(pg.h, 330);
    assert.ok(pg.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 215 330" width="215mm" height="330mm">'));
    assert.ok(pg.svg.includes("<defs>") && pg.svg.includes('id="liner"'));
    assert.ok(pg.svg.endsWith("</svg>"));
    assert.ok(!pg.svg.includes("<style"));
    assert.ok(!pg.svg.includes("filter=\"url(#grain"), "plain print: no simulated grain");
  }
  assert.equal(out.pages[6].label, "vow booklet covers");
  assert.equal(out.pages[7].label, "vow booklet insides");
  assert.equal(out.pages[6].duplex, "front");
  assert.equal(out.pages[7].duplex, "back");
  assert.ok(out.pages[6].svg.includes("His vows") && out.pages[6].svg.includes("Her vows"));
  assert.ok(out.pages[7].svg.includes("My promises to you,"));
  assert.equal(out.pages[8].label, "Envelope liner paper");
  assert.ok(out.pages[8].svg.includes('fill="url(#liner)"'));
  assert.ok(out.pages[0].label.length > 0);
  const all = out.pages.map((p) => p.svg).join("");
  assert.ok(all.includes("Akad nikah at 07.00, resepsi at 08.00"));
  assert.ok(all.includes("Sunday, the seventeenth of January"));
  assert.ok(all.includes("two thousand twenty-seven"));
  assert.ok(all.includes("The first hello"));
  assert.ok(all.includes("Soto Banjar with lontong"));
  assert.deepEqual(out.warnings, SAMPLE_WARNINGS);
});

test("render: offline, no external URLs or Google Fonts", () => {
  for (const pg of render(putriYoga()).pages) {
    assert.ok(!/(href|src)="https?:/.test(pg.svg), "no external href");
    assert.ok(!/url\(\s*['"]?https?:/.test(pg.svg), "no external url()");
    assert.ok(!pg.svg.includes("fonts.googleapis"));
    assert.equal(pg.svg.match(/http/g).length, 1, "only the SVG namespace");
  }
});

test("render: resepsi only reads 'Resepsi at 08.00' with no akad", () => {
  const out = render(putriYoga(["resepsi"]), { counts: onlyCounts({ invitation: 1 }) });
  assert.equal(out.pages.length, 1);
  assert.ok(out.pages[0].svg.includes("Resepsi at 08.00"));
  assert.ok(!out.pages[0].svg.includes("Akad"));
  const details = render(putriYoga(["resepsi"]), { counts: onlyCounts({ details: 1 }) });
  assert.ok(!details.pages[0].svg.includes("Akad"));
  assert.ok(details.pages[0].svg.includes(">08.00<"));
});

test("render: text overrides reach the menu", () => {
  const p = putriYoga();
  p.texts = { ...p.texts, menu: [["Dessert", "Es buah"]] };
  const all = render(p).pages.map((pg) => pg.svg).join("");
  assert.ok(all.includes("Es buah"));
  assert.ok(!all.includes("Soto Banjar"));
});

test("render: photos and QR go through assetUrl; empty QR draws a placeholder", () => {
  const p = putriYoga();
  p.photos = ["a.jpg", "b.jpg", "c.jpg"];
  p.events[1].qr = "qr.png";
  let all = render(p).pages.map((pg) => pg.svg).join("");
  for (const f of ["a.jpg", "b.jpg", "c.jpg", "qr.png"]) assert.ok(all.includes(`href="/files/x/photos/${f}"`), f);
  all = render(putriYoga(), { counts: onlyCounts({ venue: 1 }) }).pages[0].svg;
  assert.ok(!all.includes("<image"));
  assert.ok(all.includes(">QR</text>"));
});

test("render: partial options fill defaults; counts 0 drop pieces", () => {
  const out = render(putriYoga(), { gap: 8, counts: { sticker: 0 } });
  assert.ok(out.pages.length >= 8);
  assert.ok(!out.pages.some((pg) => pg.svg.includes("#F2D592")), "no wax seal stickers");
  const none = render(putriYoga(), { counts: onlyCounts({}) });
  assert.deepEqual(none.pages, []);
  const noCut = render(putriYoga(), { cut: false, counts: onlyCounts({ thanks: 1 }) }).pages[0].svg;
  assert.ok(!noCut.includes('stroke="#9A8F84" stroke-width=".15"'));
  const cut = render(putriYoga(), { counts: onlyCounts({ thanks: 1 }) }).pages[0].svg;
  assert.ok(cut.includes('stroke="#9A8F84" stroke-width=".15"'));
});

test("render: A4 and A3 sheets", () => {
  const a4 = render(putriYoga(), {}, { id: "a4", w: 210, h: 297 });
  assert.ok(a4.pages.every((p) => p.w === 210 && p.h === 297));
  const a3 = render(putriYoga(), {}, { id: "a3", w: 297, h: 420 });
  assert.ok(a3.pages.length < 9);
});

test("render is deterministic and leaks no state between renders", () => {
  const a = render(putriYoga());
  const b = render(putriYoga());
  assert.deepEqual(b, a);
  const p = putriYoga();
  p.photos = ["a.jpg"];
  render(p);
  assert.deepEqual(render(putriYoga()), a);
});

test("render: names are escaped", () => {
  const p = putriYoga();
  p.couple.bride.short = "Ann & <Bo>";
  const all = render(p).pages.map((pg) => pg.svg).join("");
  assert.ok(all.includes("Ann &amp; &lt;Bo>"));
  assert.ok(!all.includes("Ann & <Bo>"));
});

test("venue map: street labels come from texts.venueMap, none by default", () => {
  const venueOnly = { counts: onlyCounts({ venue: 1 }) };
  const p = putriYoga();
  p.texts = {};
  for (const e of p.events) e.address = "Jl. Mawar 1, Banjarmasin"; // keep the map test apart from the address lines
  const plain = render(p, venueOnly).pages[0].svg;
  for (const l of MAP) assert.ok(!plain.includes(l), `no ${l} by default`);
  assert.ok(plain.includes("We are here") && plain.includes(">N</text>"));
  const own = render(putriYoga(), venueOnly).pages[0].svg;
  for (const l of MAP) assert.ok(own.includes(`>${l}</text>`), l);
  p.texts = { venueMap: ["Jalan Mawar"] };
  const one = render(p, venueOnly).pages[0].svg;
  assert.ok(one.includes(">Jalan Mawar</text>"));
  assert.ok(!one.includes("KM 14.400"));
});

test("warnings: sample texts still in use, only for pieces being printed", () => {
  assert.deepEqual(render(putriYoga()).warnings, SAMPLE_WARNINGS);
  const p = putriYoga();
  p.texts = { ...p.texts, schedule: [["19.00", "Resepsi", "Dinner"]] };
  assert.deepEqual(render(p).warnings, SAMPLE_WARNINGS.slice(1));
  const none = render(putriYoga(), { counts: { order: 0, menu: 0, loveStory: 0 } });
  assert.deepEqual(none.warnings, []);
  const menuOnly = render(putriYoga(), { counts: onlyCounts({ menu: 2 }) });
  assert.deepEqual(menuOnly.warnings, ["Menu still shows the sample menu"]);
});

const EN_ONLY = ["Order of the day", "Kindly reply", "Our promise", "Thank you", "The details"];
function putriYogaId(types) {
  const p = putriYoga(types);
  p.lang = "id";
  p.texts = { venueMap: [...MAP] };
  return p;
}
const allSvg = (out) => out.pages.map((pg) => pg.svg).join("");

test("supports Indonesian and English", () => {
  assert.deepEqual(piece.supports.langs, ["id", "en"]);
});

test("Indonesian render: labels and the date line are Indonesian, no English labels", () => {
  const out = render(putriYogaId());
  const all = allSvg(out);
  assert.ok(all.includes("Susunan acara"));
  assert.ok(all.includes("Minggu, 17 Januari 2027"));
  assert.ok(all.includes("Resepsi pukul 08.00") || all.includes("Akad nikah pukul 07.00, resepsi pukul 08.00"));
  for (const w of EN_ONLY) assert.ok(!all.includes(w), w);
  for (const w of [
    "The wedding of", "invite you to celebrate", "Save the date", "Formal invitation", "where it all began", "Our love story", "Two paths",
    "written by hand", "Kindly reply", "Joyfully", "Regretfully", "Number of guests", "Finding us", "We are here", "Scan for directions",
    "His vows", "Her vows", "My promises", "always", "A letter to my love", "My dearest", "Forever yours", "to each other", "for being part",
    "The bride", "The groom", "with love", "may our hearts", "Akad nikah at", "Resepsi at", "Where", "When", "the first of", "two thousand",
    "Soto Banjar with", "The first hello", "Photographs", "Lunch",
  ]) assert.ok(!all.includes(w), w);
  assert.deepEqual(out.warnings.length, 3, "the Indonesian sample texts are still the sample");
});

test("Indonesian render: the theme's Indonesian sample texts reach the pieces", () => {
  const all = allSvg(render(putriYogaId()));
  for (const w of ["Soto Banjar dengan lontong", "Makan siang", "Sapaan pertama"]) assert.ok(all.includes(w), w);
});

test("Indonesian render: resepsi only prints no Akad", () => {
  const out = render(putriYogaId(["resepsi"]), { counts: onlyCounts({ invitation: 1, details: 1 }) });
  const all = allSvg(out);
  assert.ok(all.includes("Resepsi pukul 08.00"));
  assert.ok(!all.includes("Akad"));
});

test("Indonesian render: names are escaped", () => {
  const p = putriYogaId();
  p.couple.bride.short = "<b>Ayu</b>";
  const all = allSvg(render(p));
  assert.ok(!all.includes("<b>Ayu"));
  assert.ok(/&lt;b>?ayu/i.test(all) && !all.includes("<b>"), "printed as text");
});

test("English render prints no Indonesian date words", () => {
  const all = allSvg(render(putriYoga()));
  for (const w of ["Susunan acara", "Januari", "Minggu", "Pernikahan", "pukul", "Terima kasih"]) assert.ok(!all.includes(w), w);
});

test("a label override prints as text, in both languages", () => {
  for (const mk of [putriYoga, putriYogaId]) {
    const p = mk();
    p.texts["keepsake.rsvpTitle"] = '<b>x</b> A & "B"';
    p.texts["keepsake.bookmark"] = ["<i>1</i>", "A & B", '"3"'];
    const all = allSvg(render(p));
    assert.ok(!all.includes("<b>x") && !all.includes("<i>1"), "no raw markup");
    assert.ok(all.includes("&lt;b>x&lt;/b> A &amp; &quot;B&quot;"));
    assert.ok(all.includes("&lt;i>1&lt;/i>") && all.includes("&quot;3&quot;"));
  }
});

test("Indonesian register: formal, no Anda or -mu forms", () => {
  const all = allSvg(render(putriYogaId()));
  assert.ok(all.includes("Bapak/Ibu/Saudara/i"));
  assert.ok(all.includes("Pindai untuk petunjuk arah"));
  for (const w of ["Anda", "untukmu", "milikmu", "Scan "]) assert.ok(!all.includes(w), w);
});

// Round 9: the photo card's names take three lines at most (a fourth would reach up over the
// photo's frame), shrinking to 7 pt and no further
test("photo card: long names on three lines at most, at 7 pt or more, under the photo", () => {
  const couples = [
    ["Raden Ajeng Siti Nurhaliza Kusumawardhani Putri", "Raden Mas Muhammad Yoga Adha Pratama Wicaksono"],
    ["Putri Nabella Ramadhani Kusumawardhani", "Muhammad Yoga Adha Pratama Wicaksono Saputra"],
    ["Sri Ayu Dewi Lestari Putri", "Eko Budi Adi Nugroho Saputra"],
  ];
  for (const [bride, groom] of couples) {
    const p = putriYoga();
    p.couple.bride = { ...p.couple.bride, short: bride, full: bride };
    p.couple.groom = { ...p.couple.groom, short: groom, full: groom };
    const svg = render(p, { counts: onlyCounts({ polaroid: 1 }) }).pages.map((pg) => pg.svg).join("");
    const names = [...svg.matchAll(/<text\b[^>]*y="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]*)<\/text>/g)]
      .filter((m) => /Dancing|Satisfy|cursive/.test(m[0]) && m[3].trim());
    assert.ok(names.length >= 1 && names.length <= 3, `${bride}: ${names.length} name lines`);
    for (const m of names) assert.ok(Number(m[2]) >= Math.ceil(((7 * 25.4) / 72) * 100) / 100, `${bride}: ${m[3]} at ${m[2]}`);
  }
});
