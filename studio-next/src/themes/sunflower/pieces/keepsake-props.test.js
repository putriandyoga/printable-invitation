// Ported from studio/test/keepsake-props.test.js: every case that needs only the engine, with its
// assertions unchanged. The browser, export and parity cases are in test-print/keepsake-props.test.js.
import { test } from "vitest";
import assert from "node:assert/strict";
import { getTheme } from "@/themes/registry";
import { resolveTexts } from "@/engine/project.js";
import { frame } from "@/engine/page.js";
import { sampleProject as putriYoga } from "@/engine/fixtures.js";
import { calendarOf } from "./keepsake-props.js";

const theme = getTheme("sunflower");
const errors = []; // the registry imports its themes statically: there are no load errors
const piece = theme && theme.pieces.find((p) => p.id === "keepsake-props");
const A4 = { id: "a4", w: 210, h: 297 };
const ENGLISH_BANNED = ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut"];
const ARABIC = /[؀-ۿ]/;

function render(project, options = {}) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  return piece.render({ project, texts, options, paper: A4, lang: project.lang, theme, assetUrl: (f) => `/photos/${f}` });
}
// the printed words of an SVG page, one <text> per entry (tspans joined in)
const words = (svg) => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
const allWords = (out) => out.pages.map((p) => words(p.svg).join("\n")).join("\n");
// The page's own data: the source writes the relation in lower case after the first word.
const sourceProject = (over = {}) => putriYoga({
  islamic: true, bismillah: true,
  project: { couple: { bride: { relation: "Putri sulung" }, groom: { relation: "Putra bungsu" } } },
  ...over,
});

test("the keepsake props piece loads", () => {
  assert.deepEqual(errors, []);
  assert.ok(piece, "keepsake-props piece loaded");
  assert.ok(theme.pieces.some((p) => p.id === "keepsake-props"), "listed in theme.json");
  assert.deepEqual(piece.papers, [A4]);
  assert.deepEqual(piece.supports, { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] });
  const opt = (k) => piece.options.find((o) => o.key === k);
  assert.deepEqual(piece.options.map((o) => [o.key, o.type]), [["photo1", "choice"], ["photo2", "choice"], ["sheets", "counts"]]);
  for (const k of ["photo1", "photo2"]) {
    assert.equal(opt(k).choicesFrom, "photos");
    assert.equal(opt(k).default, "");
    assert.deepEqual(opt(k).choices.map((c) => c.value), ["", "none"]);
  }
  assert.deepEqual(opt("sheets").default, { sheet1: 1, sheet2: 1, sheet3: 1, sheet4: 1, sheet5: 1, sheet6: 1 });
  assert.equal(opt("sheets").items.length, 6);
  for (const k of ["quoteTitle", "quote", "ribbonText", "verse", "verseRef", "roles", "wife", "husband", "sah", "justMarried", "alhamdulillah", "rsvp", "invite1", "invite2"]) {
    assert.ok(piece.textKeys.includes(`props.${k}`), `textKeys has props.${k}`);
  }
  for (const key of piece.textKeys) {
    assert.ok(key in theme.texts.id, `id has ${key}`);
    assert.ok(key in theme.texts.en, `en has ${key}`);
  }
  assert.deepEqual(theme.texts.id["props.roles"], ["The Bride", "The Groom"]);
  assert.deepEqual(theme.texts.id["props.rsvp"], ["Konfirmasi Kehadiran", "Hadir", "Berhalangan"]);
});

test("six A4 portrait SVG sheets by default; counts repeat or drop sheets", () => {
  const out = render(sourceProject());
  assert.equal(out.pages.length, 6);
  for (const p of out.pages) {
    assert.equal(p.w, 210);
    assert.equal(p.h, 297);
    assert.match(p.svg, /^<svg [^>]*viewBox="0 0 210 297"/);
    assert.ok(p.svg.includes('<symbol id="sf"'), "each page carries its symbols");
  }
  const more = render(sourceProject(), { sheets: { sheet1: 2, sheet3: 0 } });
  assert.equal(more.pages.length, 6);
  assert.deepEqual(more.pages.map((p) => p.label.split(",")[0]), ["Sheet 1", "Sheet 1", "Sheet 2", "Sheet 4", "Sheet 5", "Sheet 6"]);
  const none = render(sourceProject(), { sheets: { sheet1: 0, sheet2: 0, sheet3: 0, sheet4: 0, sheet5: 0, sheet6: 0 } });
  assert.equal(none.pages.length, 0);
  assert.ok(none.warnings.some((w) => /sheet/i.test(w)));
  assert.equal(render(sourceProject(), { sheets: { sheet6: 500 } }).pages.length, 5 + 200, "counts are capped at 200");
});

test("the calendar comes from the first event's date", () => {
  assert.deepEqual(calendarOf("2027-01-17"), { first: 5, days: 31, day: 17, month: 1, year: 2027 });
  // 14 February 2027: the grid's first column is Sunday; the 1st is a Monday, the month has 28 days
  const feb = calendarOf("2027-02-14");
  assert.deepEqual(feb, { first: 1, days: 28, day: 14, month: 2, year: 2027 });
  const p = sourceProject();
  p.events = p.events.map((e) => ({ ...e, date: "2027-02-14" }));
  const sheet1 = render(p).pages[0].svg;
  const cells = [...sheet1.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="middle" font-family="(?:DM Sans|Playfair Display)[^"]*"[^>]*font-size="(?:2\.6|3\.2|3\.4)"[^>]*>([^<]+)<\/text>/g)]
    .map((m) => ({ x: Number(m[1]), y: Number(m[2]), t: m[3] }));
  const head = cells.filter((c) => c.y === 44);
  assert.deepEqual(head.map((c) => c.t), ["S", "M", "T", "W", "T", "F", "S"], "the week starts on Sunday");
  const days = cells.filter((c) => c.y > 44 && c.y < 105); // the calendar's grid, above its couple line
  assert.deepEqual(days.map((c) => c.t), Array.from({ length: 28 }, (_, i) => String(i + 1)), "28 days");
  assert.equal(days[0].x, head[1].x, "the 1st sits under Monday");
  assert.equal(days[13].x, head[0].x, "the 14th sits under Sunday");
  assert.ok(sheet1.includes(">FEBRUARY 2027<"));
  assert.ok(sheet1.includes(">Februari<"), "date block month in the project's language");
  assert.ok(sheet1.includes(">14<"));
});

test("the sheets carry the couple, the dates, the times and the parents", () => {
  const out = render(sourceProject());
  const text = allWords(out);
  for (const s of [
    "THE WEDDING OF", "Putri", "Yoga", "Sunday, 17 January 2027", "Together with our families, we joyfully celebrate",
    "AKAD 07.00 · RESEPSI 08.00", "Save the Date", "JANUARY 2027", "Januari", "2027", "17 · 01 · 2027",
    "Putri’s", "Vows", "Under the Same Sun", "A little love, a lifetime promise", "Putri &amp; Yoga, 17 Januari 2027",
    "Putri Nabella, S.Kom", "Putri sulung dari", "Bapak Samsi (Anci Bengkel)", "&amp; Ibu Rusinah", "Putra bungsu dari",
    "Minggu, 17 Januari 2027", "Akad Nikah", "07:00 AM", "Resepsi", "08:00 AM - Selesai", "Kediaman Keluarga Mempelai Wanita",
    "Konfirmasi Kehadiran", "Hadir", "Berhalangan", "Nama:", "Jumlah tamu:", "Thank", "you", "Istri", "Suami", "Just", "Married",
  ]) {
    assert.ok(text.includes(s), `missing ${s}`);
  }
  const sheet4 = out.pages[3].svg;
  assert.ok(sheet4.includes('font-size="3.3" fill="#FBF3E4">Muhammad Yoga Adha Pratama, S.Kom<'), "a long full name prints smaller");
});

test("missing parents print no empty parents lines", () => {
  const p = sourceProject({ project: { couple: { bride: { father: "", mother: "" }, groom: { relation: "Putra bungsu", father: "", mother: "Nani Elliawati" } } } });
  const sheet4 = words(render(p).pages[3].svg);
  assert.ok(!sheet4.some((w) => /^Bapak|Putri sulung dari/.test(w)), "no bride parents block");
  assert.ok(sheet4.includes("Putra bungsu dari") && sheet4.includes("Ibu Nani Elliawati"), "the groom's mother alone, no &");
  assert.ok(!sheet4.some((w) => w.startsWith("&amp;")));
});

test("resepsi only: one row on the event card and no akad anywhere", () => {
  const p = sourceProject({ resepsiOnly: true });
  const out = render(p);
  const text = allWords(out);
  assert.ok(!/akad/i.test(text), "no Akad label or time");
  assert.ok(text.includes("RESEPSI 08.00"));
  const sheet4 = out.pages[3].svg;
  const rows = [...sheet4.matchAll(/<text x="([\d.]+)" y="179"[^>]*>([^<]+)<\/text>/g)].map((m) => [Number(m[1]), m[2]]);
  assert.deepEqual(rows, [[105, "Resepsi"]], "one centred row");
  assert.ok(text.includes("08:00 AM - Selesai"));
  assert.ok(!sheet4.includes("M105 173V190"), "no divider between rows");
  const both = render(sourceProject()).pages[3].svg;
  assert.ok(both.includes("M105 173V190"), "two rows keep the divider");
});

test("religious lines follow the project's choices", () => {
  const off = render(putriYoga({ project: { couple: { bride: { relation: "Putri sulung" } } } }));
  const text = allWords(off);
  assert.ok(!ARABIC.test(off.pages.map((p) => p.svg).join("")), "no Arabic");
  for (const s of ["QS.", "Alhamdulillah", "SAH!", "Allah", "Dan di antara tanda-tanda"]) assert.ok(!text.includes(s), `${s} printed`);
  for (const s of [theme.texts.id["props.versePlain"][0], theme.texts.id["props.sahPlain"], theme.texts.id["props.alhamdulillahPlain"]]) {
    assert.ok(text.includes(s), `neutral line missing: ${s}`);
  }
  const islamic = allWords(render(putriYoga({ islamic: true })));
  for (const s of ["QS. AR-RUM : 21", "Alhamdulillah", "SAH!", "Dan di antara tanda-tanda (kebesaran)-Nya ialah Dia menciptakan"]) {
    assert.ok(islamic.includes(s), `missing ${s}`);
  }
  assert.ok(!ARABIC.test(render(putriYoga({ islamic: true })).pages.map((p) => p.svg).join("")), "bismillah off: no Arabic");
  const sheet3 = render(putriYoga({ bismillah: true })).pages[2].svg;
  const bismillah = theme.texts.id["props.bismillah"];
  assert.ok(sheet3.includes(`font-family="Amiri,serif" font-weight="700" font-size="8.5" direction="rtl" fill="#6A2420">${bismillah}</text>`));
  assert.equal(bismillah, "\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u0651\u064e\u0647\u0650 \u0627\u0644\u0631\u0651\u064e\u062d\u0652\u0645\u064e\u0670\u0646\u0650 \u0627\u0644\u0631\u0651\u064e\u062d\u0650\u064a\u0645\u0650", "the page's bismillah");
});

test("photos: the first two by default, a chosen one, or the empty frame", () => {
  const p = sourceProject({ project: { photos: ["one.jpg", "two & three.jpg", "four.jpg"] } });
  const sheet5 = (opts) => render(p, opts).pages[4].svg;
  const hrefs = (svg) => [...svg.matchAll(/<image href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(hrefs(sheet5()), ["/photos/one.jpg", "/photos/two &amp; three.jpg"]);
  assert.deepEqual(hrefs(sheet5({ photo1: "four.jpg", photo2: "none" })), ["/photos/four.jpg"]);
  assert.ok(sheet5({ photo2: "none" }).includes("pilih foto di atas, atau tempel foto di sini"));
  const missing = render(p, { photo1: "gone.jpg" });
  assert.deepEqual(hrefs(missing.pages[4].svg), ["/photos/two &amp; three.jpg"]);
  assert.ok(missing.warnings.some((w) => w.includes("gone.jpg")));
  const noPhotos = render(sourceProject()).pages[4].svg;
  assert.deepEqual(hrefs(noPhotos), []);
  assert.equal((noPhotos.match(/pilih foto di atas/g) || []).length, 2);
  const one = render(sourceProject({ project: { photos: ["solo.jpg"] } })).pages[4].svg;
  assert.deepEqual(hrefs(one), ["/photos/solo.jpg"], "one photo: the second frame stays empty");
});

test("an English project prints no Indonesian", () => {
  for (const islamic of [true, false]) {
    const out = render(putriYoga({ lang: "en", islamic, bismillah: islamic, project: { couple: { bride: { relation: "Eldest daughter" }, groom: { relation: "Youngest son" } } } }));
    const text = allWords(out);
    for (const w of [...ENGLISH_BANNED, "Hadir", "Berhalangan", "Konfirmasi", "Istri", "Suami", "Nama", "Jumlah", "pilih foto", "Bapak", "Ibu "]) {
      assert.ok(!text.includes(w), `"${w}" on an English page (islamic ${islamic})`);
    }
    for (const s of ["Sunday, 17 January 2027", "Wife", "Husband", "Eldest daughter of", "Mr. Samsi (Anci Bengkel)", "&amp; Mrs. Rusinah", "08:00 AM until finish", "Putri &amp; Yoga, 17 January 2027"]) {
      assert.ok(text.includes(s), `missing ${s}`);
    }
  }
});

test("names print as text, escaped", () => {
  const p = putriYoga({ islamic: true, bismillah: true, project: { couple: { bride: { short: "<b>x</b>" }, groom: { short: 'A & "B"' } } } });
  const out = render(p);
  const svg = out.pages.map((pg) => pg.svg).join("");
  assert.ok(!svg.includes("<b>x</b>"), "raw markup");
  assert.ok(!svg.includes('A & "B"'), "raw ampersand and quotes");
  assert.ok(svg.includes("&lt;b&gt;x&lt;/b&gt;"));
  assert.ok(svg.includes("A &amp; &quot;B&quot;"));
  assert.ok(svg.includes("&lt;b&gt;x&lt;/b&gt;’s"), "vows title");
  assert.ok(svg.includes("&lt;<tspan"), "seal initial escaped");
  assert.ok(svg.includes("&lt;b&gt;x&lt;/b&gt; &amp; A &amp; &quot;B&quot;"), "couple line");
});

test("framing with bleed keeps the SVG page", () => {
  const fr = frame(render(sourceProject()).pages[0], { bleed: true });
  assert.equal(fr.w, 226);
  assert.ok(fr.svg.includes("THE WEDDING OF"));
});

test("no date: no calendar days, no dates and a warning", () => {
  const p = sourceProject();
  p.events = p.events.map((e) => ({ ...e, date: "" }));
  const out = render(p);
  assert.ok(out.warnings.some((w) => /date/i.test(w)));
  const text = allWords(out);
  assert.ok(!text.includes("2027") && !text.includes("January"));
  assert.ok(!/>(31|28)</.test(out.pages[0].svg), "no day numbers");
});

const longNames = () => sourceProject({
  project: {
    couple: {
      bride: { short: "Kanokwan Sasmita", full: "Kanokwan Sasmita Rahmawati Kusumawardhani", title: "S.Kom., M.Kom." },
      groom: { short: "Muhammad Yoga Adha", full: "Muhammad Yoga Adha Pratama Wijaya Kusuma", title: "S.Kom., M.T." },
    },
  },
});

test("long names shrink by length; short names keep the page's sizes", () => {
  const short = render(sourceProject()).pages;
  const long = render(longNames()).pages;
  const sizeAt = (svg, y, text) => {
    const m = new RegExp(`<text x="[\\d.]+" y="${y}"[^>]*font-size="([\\d.]+)"[^>]*>${text}</text>`).exec(svg);
    return m && Number(m[1]);
  };
  assert.equal(sizeAt(short[0].svg, 73, "Putri"), 19);
  assert.equal(sizeAt(short[0].svg, 220, "Putri"), 14);
  assert.ok(sizeAt(long[0].svg, 73, "Kanokwan Sasmita") < 19);
  assert.ok(sizeAt(long[0].svg, 266, "Muhammad Yoga Adha") < 14);
  assert.equal(sizeAt(short[4].svg, 220.5, "Istri"), 11);
});

// Round 9: a bride's name with a descender keeps the main card's "&" at its size (10): the "&"
// and everything under it move down instead.
test("main card: the & stays at 10 under a bride's name with a descender", () => {
  const amp = (svg) => [...svg.matchAll(/<text\b([^>]*)>&amp;<\/text>/g)].map((m) => m[1]);
  const mainAmp = (bride) => {
    const p = putriYoga();
    p.couple.bride = { ...p.couple.bride, short: bride };
    const sheet1 = render(p).pages[0].svg;
    // the main card's "&": the one at x 72 (the card is 120 wide at x 12)
    return amp(sheet1).find((a) => /x="72"/.test(a));
  };
  const base = mainAmp("Putri");
  assert.match(base, /font-size="10"/);
  for (const bride of ["Ayu", "Wahyu", "Fauzan", "Fajar", "Nugroho"]) {
    const a = mainAmp(bride);
    assert.match(a, /font-size="10"/, bride);
    assert.equal(Number(/y="([\d.]+)"/.exec(a)[1]), Number(/y="([\d.]+)"/.exec(base)[1]) + 3, bride);
  }
});
