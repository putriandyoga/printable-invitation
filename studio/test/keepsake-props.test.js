import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { loadThemes } from "../server/themes.js";
import { startServer } from "../server/http.js";
import { resolveTexts } from "../shared/project.js";
import { frame } from "../shared/page.js";
import { baseOf } from "./helpers.js";
import { calendarOf } from "../themes/sunflower/pieces/keepsake-props.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const themesDir = path.join(here, "..", "themes");
const { themes, errors } = await loadThemes(themesDir);
const theme = themes.find((t) => t.id === "sunflower");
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

let dataDir, srv;
before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-props-"));
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {}, ghostscript: false });
});
after(async () => {
  await srv.close();
  await fs.rm(dataDir, { recursive: true, force: true });
});

test("the Arabic bismillah renders with Amiri", { timeout: 120000 }, async () => {
  const id = await createProject(srv, sourceProject());
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${baseOf(srv)}/web/print.html?project=${id}&piece=keepsake-props&paper=a4`);
    await page.waitForFunction(() => window.__printReady || window.__printError, null, { timeout: 60000 });
    const out = await page.evaluate(() => {
      const el = [...document.querySelectorAll("text")].find((t) => /[؀-ۿ]/.test(t.textContent));
      return {
        error: window.__printError || "",
        found: !!el,
        width: el ? el.getBBox().width : 0,
        family: el ? getComputedStyle(el).fontFamily : "",
        check: document.fonts.check("16px Amiri"),
        checkArabic: el ? document.fonts.check("700 16px Amiri", el.textContent) : false,
        loaded: [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Amiri" && f.status === "loaded"),
      };
    });
    assert.equal(out.error, "");
    assert.ok(out.found, "the Arabic line is on the page");
    assert.ok(out.width > 0, "the Arabic line has a width");
    assert.match(out.family, /Amiri/);
    assert.equal(out.check, true);
    assert.equal(out.checkArabic, true, "Amiri's Arabic glyphs are loaded");
    assert.equal(out.loaded, true);
  } finally {
    await browser.close();
  }
});

// [page, y of the text (or a [from, to] band), left, right]: the box (inside the card's frame, clear of its flower) each text must stay in
const BOXES = [
  [0, 73, 18.5, 125.5], [0, 101, 18.5, 125.5], // main card names
  [0, 105, 140.5, 201.5], // calendar couple line
  [0, 220, 37, 113], [0, 266, 37, 113], // name tags
  [1, 61, 114, 162], [1, 169, 114, 162], // vows covers
  [2, 118, 17, 99], // quote card couple
  [2, [172, 188], 20, 190], // couple and date ribbon (its baseline follows the fitted size)
  [3, 60, 16, 98], [3, 70, 16, 98], [3, 60, 112, 194], [3, 70, 112, 194], // profiles: short and full names
  [3, 288, 142.5, 197.5], // thank-you couple
  [4, 109, 14, 100], [4, 109, 110, 196], // photo captions
  [4, 220.5, 35, 98], [4, 220.5, 131, 194], // mini tags
];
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

test("long names stay inside their cards and tags", { timeout: 120000 }, async () => {
  const id = await createProject(srv, longNames());
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${baseOf(srv)}/web/print.html?project=${id}&piece=keepsake-props&paper=a4`);
    await page.waitForFunction(() => window.__printReady || window.__printError, null, { timeout: 60000 });
    const found = await page.evaluate((boxes) => {
      const pages = [...document.querySelectorAll("#out > .page > svg")];
      return boxes.map(([p, y, left, right]) => {
        const texts = [...pages[p].querySelectorAll("text")].filter((t) => {
          const ty = Number(t.getAttribute("y"));
          return Array.isArray(y) ? ty > y[0] && ty < y[1] : ty === y;
        });
        return texts.map((t) => { const b = t.getBBox(); return { p, y, left, right, x0: b.x, x1: b.x + b.width, text: t.textContent }; })
          .filter((b) => b.x0 < right && b.x1 > left); // the text in this box's column
      });
    }, BOXES);
    found.forEach((list, i) => {
      assert.equal(list.length, 1, `one text at box ${JSON.stringify(BOXES[i])}`);
      const b = list[0];
      assert.ok(b.x0 >= b.left && b.x1 <= b.right, `page ${b.p + 1} "${b.text}" spans ${b.x0.toFixed(1)}..${b.x1.toFixed(1)}, box ${b.left}..${b.right}`);
    });
  } finally {
    await browser.close();
  }
});

test("the photo choices list the project's photos", { timeout: 120000 }, async () => {
  const p = sourceProject({ lang: "en", project: { photos: ["beach.png", "garden.png"] } });
  const id = await createProject(srv, p);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${baseOf(srv)}/web/project.html?id=${id}`);
    await page.getByRole("heading", { name: "Putri & Yoga" }).waitFor();
    await page.getByRole("button", { name: "Keepsake props", exact: true }).click();
    const group = page.getByRole("group", { name: "Photo frame 1" });
    await group.waitFor();
    const labels = await group.getByRole("radio").evaluateAll((els) => els.map((e) => e.parentElement.textContent));
    assert.deepEqual(labels, ["First photo", "Empty frame", "beach.png", "garden.png"]);
    assert.equal(await group.getByRole("radio", { name: "First photo" }).isChecked(), true);
    await page.getByRole("group", { name: "Photo frame 2" }).getByRole("radio", { name: "beach.png" }).check();
    let options;
    for (let i = 0; i < 50; i++) {
      const disk = JSON.parse(await fs.readFile(path.join(dataDir, "projects", id, "project.json"), "utf8"));
      options = (disk.pieces["keepsake-props"] || {}).options;
      if (options && options.photo2 === "beach.png") break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(options.photo2, "beach.png");
  } finally {
    await browser.close();
  }
});

test("parity: the six sheets match keepsake-props.html", { timeout: 240000, skip: parityReady }, async () => {
  const id = await createProject(srv, sourceProject());
  const studio = await studioPdf(srv, id, { pieceId: "keepsake-props", paper: "a4" });
  const reference = await referencePdf("keepsake-props.html");
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference);
  console.log(`keepsake-props parity: worst ${(cmp.worst * 100).toFixed(3)}% (${cmp.diffs.map((d) => (d * 100).toFixed(3)).join(", ")}) over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [6, 6]);
  assert.ok(cmp.ink.every((i) => i > 0.02), "a sheet looks blank");
  assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});
