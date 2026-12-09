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
import { baseOf } from "./helpers.js";
import { fitSize } from "../themes/sunflower/pieces/keepsake-props.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const themesDir = path.join(here, "..", "themes");
const { themes, errors } = await loadThemes(themesDir);
const theme = themes.find((t) => t.id === "sunflower");
const piece = theme && theme.pieces.find((p) => p.id === "keepsake-props-gold");
const A4 = { id: "a4", w: 210, h: 297 };
const ENGLISH_BANNED = ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut"];

function render(project, options = {}) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  return piece.render({ project, texts, options, paper: A4, lang: project.lang, theme });
}
const words = (svg) => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
const allWords = (out) => out.pages.map((p) => words(p.svg).join("\n")).join("\n");
const islamicProject = (over = {}) => putriYoga({ islamic: true, ...over });

test("the gold props piece loads", () => {
  assert.deepEqual(errors, []);
  assert.ok(piece, "keepsake-props-gold piece loaded");
  assert.ok(theme.pieces.some((p) => p.id === "keepsake-props-gold"), "listed in theme.json");
  assert.deepEqual(piece.papers, [A4]);
  assert.deepEqual(piece.supports, { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] });
  for (const key of piece.textKeys) {
    assert.ok(key in theme.texts.id, `id has ${key}`);
    assert.ok(key in theme.texts.en, `en has ${key}`);
  }
  assert.equal(theme.texts.en["propsGold.times"], "Akad at {akad}, reception from {resepsi}");
  assert.equal(theme.texts.en["propsGold.timesResepsi"], "Reception from {resepsi}");
});

test("four A4 portrait SVG sheets; counts repeat or drop sheets", () => {
  const out = render(islamicProject());
  assert.equal(out.pages.length, 4);
  for (const p of out.pages) {
    assert.equal(p.w, 210);
    assert.equal(p.h, 297);
    assert.match(p.svg, /^<svg [^>]*viewBox="0 0 210 297"/);
    assert.ok(p.svg.includes('<symbol id="sfl"'), "each page carries the line flower");
  }
  assert.equal(render(islamicProject(), { sheets: { sheet1: 2, sheet3: 0 } }).pages.length, 4);
  assert.equal(render(islamicProject(), { sheets: { sheet1: 0, sheet2: 0, sheet3: 0, sheet4: 0 } }).pages.length, 0);
  assert.equal(render(islamicProject(), { sheets: { sheet4: 500 } }).pages.length, 3 + 200);
});

test("the sheets carry the names, the date words, the times and the calendar", () => {
  const out = render(islamicProject());
  const s1 = words(out.pages[0].svg);
  for (const s of ["together with their families", "Putri", "and", "Yoga", "joyfully invite you to celebrate their marriage",
    "Sunday, the seventeenth of January", "two thousand twenty-seven", "Akad at 07.00, reception from 08.00",
    "Save the date", "January 2027", "the bride", "the groom", "17", "Januari", "2027", "P", "Y"]) {
    assert.ok(s1.includes(s), `sheet 1 has ${s}`);
  }
  assert.equal(s1.filter((w) => /^\d+$/.test(w) && Number(w) <= 31).length, 31 + 1, "31 calendar days plus the numeral");
  const s2 = words(out.pages[1].svg);
  assert.ok(s2.includes("Putri’s") && s2.includes("Yoga’s") && s2.filter((w) => w === "Vows").length === 2);
  const s3 = words(out.pages[2].svg);
  assert.ok(s3.includes("QS. Ar-Rum: 21") && s3.includes("kebesaran-Nya ialah Dia menciptakan"));
});

test("resepsi only: the times line has no akad", () => {
  const out = render(islamicProject({ resepsiOnly: true }));
  const text = allWords(out);
  assert.ok(!/akad/i.test(text), "no Akad anywhere");
  assert.ok(text.includes("Reception from 08.00"));
});

test("religious off: neutral verse in the same slot, no Quran reference", () => {
  const off = render(putriYoga());
  const text = allWords(off);
  for (const s of ["QS.", "Ar-Rum", "Dan di antara tanda-tanda"]) assert.ok(!text.includes(s), `${s} printed`);
  const plain = theme.texts.id["propsGold.versePlain"];
  assert.equal(plain.length, 7, "same seven-line slot");
  for (const l of plain) assert.ok(text.includes(l), `neutral line missing: ${l}`);
  assert.ok(text.includes("PUTRI &amp; YOGA") || text.includes("PUTRI & YOGA"), "signed with the couple");
  const on = allWords(render(islamicProject()));
  assert.ok(on.includes("QS. Ar-Rum: 21") && !on.includes(plain[0]));
  // the verse card keeps the page's geometry either way
  const lines = (o) => [...o.pages[2].svg.matchAll(/<text x="60" y="([\d.]+)"/g)].map((m) => m[1]);
  assert.deepEqual(lines(off), lines(render(islamicProject())));
});

test("an English project prints no Indonesian", () => {
  for (const islamic of [true, false]) {
    const out = render(putriYoga({ lang: "en", islamic }));
    const text = allWords(out);
    for (const w of ENGLISH_BANNED) assert.ok(!text.includes(w), `"${w}" on an English page (islamic ${islamic})`);
    for (const s of ["Sunday, the seventeenth of January", "two thousand twenty-seven", "January 2027", "January", "Akad at 07.00, reception from 08.00"]) {
      assert.ok(text.includes(s), `missing ${s}`);
    }
  }
  const en = allWords(render(putriYoga({ lang: "en", islamic: true })));
  assert.ok(en.includes("affection and mercy."));
});

test("names print as text, escaped", () => {
  const p = islamicProject({ project: { couple: { bride: { short: "<b>x</b>" }, groom: { short: 'A & "B"' } } } });
  const svg = render(p).pages.map((pg) => pg.svg).join("");
  assert.ok(!svg.includes("<b>x</b>"), "raw markup");
  assert.ok(!svg.includes('A & "B"'), "raw ampersand and quotes");
  assert.ok(svg.includes("&lt;b&gt;x&lt;/b&gt;"));
  assert.ok(svg.includes("A &amp; &quot;B&quot;"));
  assert.ok(svg.includes("&lt;b&gt;x&lt;/b&gt;’s"), "vows title");
  assert.ok(svg.includes("&lt;<tspan") || svg.includes(">&lt;</text>"), "initial escaped");
});

test("no date: no calendar, no date lines and a warning", () => {
  const p = islamicProject();
  p.events = p.events.map((e) => ({ ...e, date: "" }));
  const out = render(p);
  assert.ok(out.warnings.some((w) => /date/i.test(w)));
  const text = allWords(out);
  assert.ok(!text.includes("2027") && !text.includes("January") && !text.includes("seventeenth"));
  assert.ok(!/>(31|28)</.test(out.pages[0].svg), "no day numbers");
});

test("long names shrink by length; short names keep the page's sizes", () => {
  const sizeAt = (svg, y, text) => {
    const m = new RegExp(`<text x="[\\d.]+" y="${y}"[^>]*font-size="([\\d.]+)"[^>]*>${text}</text>`).exec(svg);
    return m && Number(m[1]);
  };
  const short = render(islamicProject()).pages;
  assert.equal(sizeAt(short[0].svg, 96, "Putri"), 20);
  assert.equal(sizeAt(short[0].svg, 223, "Putri"), 13);
  assert.equal(fitSize("Putri", 20, 90), 20);
  const long = render(longNames()).pages;
  assert.ok(sizeAt(long[0].svg, 96, "Kanokwan Sasmita") < 20);
  assert.ok(sizeAt(long[0].svg, 265, "Muhammad Yoga Adha") < 13);
});

let dataDir, srv;
before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-props-gold-"));
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {}, ghostscript: false });
});
after(async () => {
  await srv.close();
  await fs.rm(dataDir, { recursive: true, force: true });
});

// [page, y of the text, left, right]: the box (inside the card's frame, clear of its flower) each text must stay in
const BOXES = [
  [0, 96, 18, 118], [0, 123, 18, 118], // main card names
  [0, 107, 138, 198], // calendar couple line
  [0, 223, 28, 118], [0, 265, 28, 118], // name tags
  [1, 66, 114, 160], [1, 170, 114, 160], // vows covers
];
const longNames = () => islamicProject({
  project: {
    couple: {
      bride: { short: "Kanokwan Sasmita" },
      groom: { short: "Muhammad Yoga Adha" },
    },
  },
});

test("long names stay inside their cards and tags", { timeout: 120000 }, async () => {
  const id = await createProject(srv, longNames());
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${baseOf(srv)}/web/print.html?project=${id}&piece=keepsake-props-gold&paper=a4`);
    await page.waitForFunction(() => window.__printReady || window.__printError, null, { timeout: 60000 });
    const found = await page.evaluate((boxes) => {
      const pages = [...document.querySelectorAll("#out > .page > svg")];
      return boxes.map(([p, y, left, right]) =>
        [...pages[p].querySelectorAll("text")].filter((t) => Number(t.getAttribute("y")) === y)
          .map((t) => { const b = t.getBBox(); return { p, left, right, x0: b.x, x1: b.x + b.width, text: t.textContent }; })
          .filter((b) => b.x0 < right && b.x1 > left));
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

test("parity: the four sheets match keepsake-props-gold.html", { timeout: 240000, skip: parityReady }, async () => {
  const id = await createProject(srv, islamicProject());
  const studio = await studioPdf(srv, id, { pieceId: "keepsake-props-gold", paper: "a4" });
  const reference = await referencePdf("keepsake-props-gold.html");
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference);
  console.log(`keepsake-props-gold parity: worst ${(cmp.worst * 100).toFixed(3)}% (${cmp.diffs.map((d) => (d * 100).toFixed(3)).join(", ")}) over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [4, 4]);
  assert.ok(cmp.ink.every((i) => i > 0.02), "a sheet looks blank");
  assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});
