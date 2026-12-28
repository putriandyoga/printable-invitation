// Ported from studio/test/keepsake-props-gold.test.js: every case that needs only the engine, with its
// assertions unchanged. The browser, export and parity cases are in test-print/keepsake-props-gold.test.js.
import { test } from "vitest";
import assert from "node:assert/strict";
import { getTheme } from "@/themes/registry";
import { resolveTexts } from "@/engine/project.js";
import { sampleProject as putriYoga } from "@/engine/fixtures.js";
import { fitSize } from "./keepsake-props.js";

const theme = getTheme("sunflower");
const errors = []; // the registry imports its themes statically: there are no load errors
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

const longNames = () => islamicProject({
  project: {
    couple: {
      bride: { short: "Kanokwan Sasmita" },
      groom: { short: "Muhammad Yoga Adha" },
    },
  },
});
