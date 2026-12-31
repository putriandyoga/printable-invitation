// Measures a theme's fonts in Chromium and writes src/themes/<id>/widths.js: for each font role,
// the advance of every character (fontWidths.js MEASURED) in each style the theme's core pieces
// print, rounded up to the next 0.01 em and grouped by width. Then it checks the estimates against
// every line those pieces print: no line may be estimated narrower than Chromium draws it. A style
// whose lines print wider than their letters (a script's joins and contextual forms) gets the
// smallest even allowance per character that clears them, and is measured again.
// So that the fit holds for any couple's names and texts, not only the fixtures', every pair of
// characters a name or text can hold (canFollow, from MEASURED) is measured too: what a pair adds
// to its two letters (a script's join, a kerning pair) goes into the width of the rarer of them
// (shareJoins). The check then takes, besides the pieces' own lines, names with accents, random
// names (some in capitals or with degrees), and the worst line those pairs can make (joinLines).
// It also fails when ordinary names come out more than MAX_MEDIAN_OVER too wide (the median) in a
// style: widths that clear every odd line must not shrink every couple's names.
//   bun scripts/font-widths.mjs [<id> ...]        (no id: every theme)
//   bun scripts/font-widths.mjs <id> --check      (only check the widths.js there is)
// The styles come from rendering every core piece with the Putri and long-name fixtures, each
// layout and option, so a weight the pieces never print is not measured (and one they start to
// print fails registry.test.ts until this is run again).
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { listThemes } from "../src/themes/registry.ts";
import { LONGER_BRIDE, sampleProject } from "../src/engine/fixtures.js";
import { resolveTexts } from "../src/engine/project.js";
import { optionsWithDefaults } from "../src/engine/options.js";
import { CLOSING, emFor, textWidth } from "../src/engine/core/fitText.js";
import { MEASURED, STEP, STYLE_CLASSES, familyOf, fittedMetrics, rolesByFamily, styleClass, textRuns, textStyles } from "../src/engine/core/fontWidths.js";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const ids = args.filter((a) => !a.startsWith("--"));
// print sizes in mm (the svg's user units): a font with an optical size axis is wider when small
const SIZES = [2.4, 3, 4, 5.5, 8, 12, 18, 28, 44];
// the figures the widths cover; tabular figures get a width of their own (tnum)
const NUMS = ["", "lining-nums"];
const TNUM = "lining-nums tabular-nums";
// names the fixtures do not have, for the check: the accents a couple's names can bring
const NAMES = ["Ömer Çelik", "Ève Ángel Ñúñez", "Łukasz Żółć", "Şükrü Gündoğan", "Ðorđe Šimić", "Søren Ærø", "Ţuţu Ştefan", "Mḥammad ʿAlī", "Đặng Thị Hằng", "Zoë van Dijk-IJsselmeer", "Siti K.", "Dewi R., S.Pd.", "Ayu, MBA"];

// Ordinary names, typed in mixed case: in any style their estimate's median may be at most
// MAX_MEDIAN_OVER wider than Chromium draws them, at the size the style mostly prints (the median
// of its lines' sizes: a font with an optical size axis is measured at its widest, the smallest
// size), so that widths that clear every odd line do not shrink every couple's names.
const ORDINARY = ["Dewi Lestari", "Gita", "Tiara", "Siti Nurhaliza", "Putri Ayu", "Rizky Pratama", "Budi Santoso", "Ayu Ningtyas", "Kevin Wijaya", "Nadia", "Yoga", "Andi Saputra", "Maria Kristina", "Rahmat Hidayat", "Fitri Handayani", "Bayu Aditya", "Indah Permata", "Michael", "Sarah Johnson", "Anisa Rahma", "Dimas Anggara", "Lestari", "Wulan Sari", "Hendra Gunawan", "Citra Kirana"];
const MAX_MEDIAN_OVER = 0.08;

// Random names from the characters MEASURED holds, for the check: words of 2 to 12 letters, a
// capital first, now and then an accented letter, an apostrophe or a hyphen, or a full stop after
// it; one name in eight typed all in capitals, and one in five with degrees after it ("Ayu, S.Pd.,
// M.Kom.", "Ayu, MBA"): capitals and small letters each followed by a full stop, or a few capitals
// (fixed seed).
const LETTERS = Array.from(MEASURED).filter((c) => /\p{L}/u.test(c));
const BASIC = Array.from("abcdefghijklmnopqrstuvwxyz");
function randomNames(count, seed = 7) {
  let x = seed;
  const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const upper = (c) => c.toLocaleUpperCase("id").slice(0, 1);
  const out = [];
  for (let i = 0; i < count; i++) {
    const words = [];
    for (let w = 0, n = 1 + Math.floor(rnd() * 3); w < n; w++) {
      let word = upper(pick(LETTERS));
      for (let k = 1, len = 2 + Math.floor(rnd() * 11); k < len; k++) {
        const r = rnd();
        word += r < 0.2 ? pick(LETTERS).toLocaleLowerCase("id") : r < 0.23 ? pick(["'", "-"]) : pick(BASIC);
      }
      words.push(rnd() < 0.1 ? word + "." : word);
    }
    let name = words.join(" ");
    if (rnd() < 0.125) name = name.toLocaleUpperCase("id");
    if (rnd() < 0.2) {
      const degrees = [];
      for (let d = 0, n = 1 + Math.floor(rnd() * 3); d < n; d++) {
        let deg = "";
        if (rnd() < 0.25) {
          // capitals with no full stops ("MBA", "SH")
          for (let k = 0, len = 2 + Math.floor(rnd() * 2); k < len; k++) deg += upper(pick(BASIC));
        } else {
          for (let k = 0, len = 1 + Math.floor(rnd() * 3); k < len; k++) {
            deg += upper(pick(BASIC));
            for (let l = 0, m = Math.floor(rnd() * 3); l < m; l++) deg += pick(BASIC);
            deg += ".";
          }
        }
        degrees.push(deg);
      }
      name += ", " + degrees.join(", ");
    }
    out.push(name);
  }
  return out;
}

// The pairs a couple's names and texts can hold, measured at these sizes (mm), in every style. In
// mixed case: a small letter after a letter or a figure ("17th"); figures together; a letter or
// figure, then a closing mark (. , ' ’ - ) : ; ! ? ” " … / &); a full stop, then a comma ("S.Pd.,
// M.T."); an opening mark (( ‘ “ " ' - / &), then a letter or figure; a figure and a mark either
// way. Not a small letter before a capital, nor other marks together, nor two capitals: those go
// in capitals text's own widths (capsWidths), with the same pairs but no small letter and a capital
// after a capital, and a mixed-case line pays capsJoin for each two capitals side by side. The
// worst line is sought up to JOIN_LEN characters.
const JOIN_CHARS = Array.from(MEASURED).filter((c) => c !== " ");
const JOIN_SIZES = [4, 18];
const CLOSE = CLOSING;
const OPEN = new Set("(‘“\"'-/&");
const kindOf = (c) => (/\p{Lu}/u.test(c) ? "U" : /\p{Ll}/u.test(c) ? "L" : /[0-9]/.test(c) ? "D" : "P");
function canFollow(a, b, caps) {
  const ka = kindOf(a), kb = kindOf(b);
  if (caps && (ka === "L" || kb === "L")) return false;
  if (kb === "L") return ka === "L" || ka === "U" || ka === "D" || OPEN.has(a);
  if (kb === "U") return (caps && ka === "U") || OPEN.has(a);
  if (kb === "D") return ka === "D" || ka === "P";
  if (a === "." && b === ",") return true;
  return ka !== "P" && CLOSE.has(b);
}
const isCapsPair = (a, b) => kindOf(a) === "U" && kindOf(b) === "U";
// for each character (by index), the indexes of the characters it can follow, in mixed case and in
// capitals text
const JOIN_BEFORE = { mixed: JOIN_CHARS.map((b) => JOIN_CHARS.flatMap((a, i) => (canFollow(a, b, false) ? [i] : []))), caps: JOIN_CHARS.map((b) => JOIN_CHARS.flatMap((a, i) => (canFollow(a, b, true) ? [i] : []))) };
// the pair texts measured: [i, j] and "ab"
const joinPairs = (before) => before.flatMap((is, j) => is.map((i) => [i, j]));
const JOIN_LEN = 48;

const LONG_GROOM = "Muhammad Yoga Adha Pratama Wicaksono";
const LONG_VENUE = "Gedung Serbaguna Masjid Agung Al-Ikhlas Kecamatan Sukmajaya";
function fixtures() {
  const photos = (p) => ({ ...p, photos: ["prewed.jpg", "prewed2.jpg"] });
  const long = sampleProject({ lang: "id", longNames: true, islamic: true, bismillah: true, map: "map.png", qr: "qr.png" });
  long.couple.groom.full = LONG_GROOM;
  long.couple.groom.short = LONG_GROOM;
  long.couple.bride.short = "Putri Nabella Ramadhani";
  long.events = long.events.map((e) => ({ ...e, venue: LONG_VENUE, address: e.address + ", Kelurahan Sukmajaya, Kecamatan Sukmajaya, Kota Depok, Jawa Barat 16412" }));
  const longEn = { ...structuredClone(long), lang: "en" };
  // a bride's name longer still (src/engine/fixtures.js LONGER_BRIDE)
  const longer = structuredClone(long);
  longer.couple.bride.short = LONGER_BRIDE;
  return [sampleProject({ lang: "id" }), photos(sampleProject({ lang: "en", map: "map.png", qr: "qr.png" })), photos(long), photos(longEn), photos(longer)];
}
function variants(piece) {
  const list = [{}];
  for (const o of piece.options || []) {
    if (o.key === "stock") continue;
    if (o.type === "choice") for (const c of o.choices || []) if (c.value !== o.default) list.push({ [o.key]: c.value });
    if (o.type === "bool") list.push({ [o.key]: !o.default });
  }
  return list;
}

// Every text style the theme's core pieces print: { role, cls, weight, italic, nums, size, ls, text },
// and as out.runs the lines in more than one style (textRuns: the couple's one-row names).
async function printedStyles(theme) {
  const roles = rolesByFamily(theme.tokens.fonts);
  const out = [];
  out.runs = [];
  for (const piece of theme.pieces.filter((p) => p.core)) {
    for (const project of fixtures()) {
      for (const v of variants(piece)) {
        const paper = piece.papers.find((p) => p.id === piece.defaultPaper) || piece.papers[0];
        const res = await piece.render({
          project, texts: resolveTexts(theme.texts, project.lang, project.texts), options: optionsWithDefaults(piece, v),
          paper, lang: project.lang, theme, assetUrl: (f) => `/files/x/${f}`,
        });
        for (const page of res.pages || []) {
          out.runs.push(...textRuns(page.svg || ""));
          for (const st of textStyles(page.svg || "")) {
            for (const role of roles[st.family] || []) out.push({ ...st, role, cls: styleClass(st.italic, st.weight) });
          }
        }
      }
    }
  }
  return out;
}

// Runs jobs ({ family, weight, italic, nums, opsz, size, ls, text }) in the page: for each, its advance
// (getComputedTextLength), its box's width (getBBox, which takes in ink that reaches past the
// advance: an italic's or a swash's overhang) and how far that ink reaches left of the start and
// right of the advance, all in mm.
function measureInPage(jobs) {
  const make = (svg, j) => {
    if (j.markup) {
      // a whole printed <text>, its tspans included, set at the origin
      const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${j.markup}</svg>`, "image/svg+xml");
      const t = document.importNode(doc.documentElement.firstElementChild, true);
      t.setAttribute("x", "0");
      t.setAttribute("y", "10");
      t.setAttribute("text-anchor", "start");
      svg.appendChild(t);
      return t;
    }
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("x", "0");
    t.setAttribute("y", "10");
    t.setAttribute("font-family", j.family);
    t.setAttribute("font-size", String(j.size));
    t.setAttribute("font-weight", String(j.weight));
    if (j.italic) t.setAttribute("font-style", "italic");
    if (j.ls) t.setAttribute("letter-spacing", String(j.ls));
    // the optical size as layout.js opszOf sets it (the points of the size in mm)
    const css = [j.nums && `font-variant-numeric:${j.nums}`, j.opsz && `font-variation-settings:'opsz' ${Math.round((j.size * 72) / 25.4 * 10) / 10}`].filter(Boolean);
    if (css.length) t.setAttribute("style", css.join(";"));
    t.setAttribute("xml:space", "preserve");
    t.textContent = j.text;
    svg.appendChild(t);
    return t;
  };
  // the advance at the print view's scale (1 mm = 1 unit at 96 dpi), the box ten times larger:
  // getBBox snaps to whole CSS pixels, which at 1:1 is up to 0.26 mm
  const flat = jobs.map((j) => make(document.getElementById("s"), j));
  const zoom = jobs.map((j) => make(document.getElementById("z"), j));
  const out = flat.map((t, i) => {
    const len = t.getComputedTextLength();
    const bb = zoom[i].getBBox();
    return { len, box: bb.width, left: Math.max(0, -bb.x), right: Math.max(0, bb.x + bb.width - len) };
  });
  for (const t of [...flat, ...zoom]) t.remove();
  return out;
}

// The advance (mm) of each text in one style: { family, weight, italic, size, texts }, one <text>
// reused, which is far quicker than an element each for the tens of thousands of pairs.
function advancesInPage(job) {
  const svg = document.getElementById("s");
  const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
  t.setAttribute("x", "0");
  t.setAttribute("y", "10");
  t.setAttribute("font-family", job.family);
  t.setAttribute("font-size", String(job.size));
  t.setAttribute("font-weight", String(job.weight));
  if (job.italic) t.setAttribute("font-style", "italic");
  t.setAttribute("xml:space", "preserve");
  svg.appendChild(t);
  const out = job.texts.map((text) => {
    t.textContent = text;
    return t.getComputedTextLength();
  });
  t.remove();
  return out;
}

// The worst line the pairs of JOIN_CHARS can make in each style the pieces print: a line prints
// as wide as its letters measured alone plus what each pair adds where it meets (a script's join,
// a kerning pair), and is estimated at its letters' widths. For each style and size, the most a
// line of up to JOIN_LEN characters prints past its estimate, found pair after pair (the longest
// path), with that line spelled out. Lines over by more than 0.001 mm come back as rows for check.
async function joinLines(page, used, metrics) {
  const styles = new Map();
  for (const u of used) {
    const k = [u.role, u.family, u.weight, u.italic].join("|");
    if (!styles.has(k)) styles.set(k, u);
  }
  const chars = JOIN_CHARS;
  const n = chars.length;
  const rows = [];
  const mixedOnly = JSON.parse(JSON.stringify(metrics, (k, v) => (k === "capsGlyphs" || k === "capsJoin" ? undefined : v)));
  for (const u of styles.values()) {
    for (const mode of ["mixed", "caps"]) {
      const before = JOIN_BEFORE[mode];
      const pairs = joinPairs(before);
      // the estimate's width of each character in such a line, in em: in mixed case its glyphs
      // (a lone capital would count as capitals text), in capitals text its own widths
      const est = chars.map((c) => emFor(c, u.role, mode === "caps", mode === "caps" ? metrics : mixedOnly, { italic: u.italic, weight: u.weight }));
      for (const size of JOIN_SIZES) {
        const job = { family: u.family, weight: u.weight, italic: u.italic, size };
        const one = await page.evaluate(advancesInPage, { ...job, texts: chars });
        const two = await page.evaluate(advancesInPage, { ...job, texts: pairs.map(([i, j]) => chars[i] + chars[j]) });
        // per character: how far its own advance is past its estimate; per pair: what it adds
        const own = one.map((w, i) => w / size - est[i]);
        const join = new Map(pairs.map(([i, j], k) => [i * n + j, (two[k] - one[i] - one[j]) / size]));
        let best = own.slice();
        const from = [];
        let worst = { over: -Infinity };
        for (let k = 1; k <= JOIN_LEN; k++) {
          for (let j = 0; j < n; j++) if (best[j] / k > worst.over) worst = { over: best[j] / k, k, j };
          if (k === JOIN_LEN) break;
          const next = new Array(n).fill(-Infinity);
          const back = new Int32Array(n);
          for (let j = 0; j < n; j++) {
            for (const i of before[j]) {
              const v = best[i] + join.get(i * n + j) + own[j];
              if (v > next[j]) { next[j] = v; back[j] = i; }
            }
          }
          from.push(back);
          best = next;
        }
        // the worst line, spelled back from its last character
        let j = worst.j;
        let text = chars[j];
        for (let k = worst.k - 1; k >= 1; k--) {
          j = from[k - 1][j];
          text = chars[j] + text;
        }
        const e = Array.from(text).reduce((a, c) => a + est[chars.indexOf(c)], 0);
        rows.push({ ...u, size, ls: 0, nums: "", text, est: e * size, real: (e + worst.over * worst.k) * size, pairs: mode });
      }
    }
  }
  return rows;
}

// How common a character is in a couple's names and texts, roughly: what it costs to widen it.
const COMMON = (c) => (/[a-z]/.test(c) ? 10 : /[A-Z]/.test(c) ? 3 : /[0-9.,'\-]/.test(c) ? 2 : /\p{L}/u.test(c) ? 0.3 : 0.2);

// Lays what each pair adds ([i, j, em], i before j) on its characters: right[i] for what i adds
// before any character, left[j] for what j adds after any, so that right[i] + left[j] covers every
// pair. The largest first, on the rarer of the two (both halves when as common), then each side
// is lowered to what its pairs still need.
function shareJoins(joins) {
  const n = JOIN_CHARS.length;
  const right = new Array(n).fill(0);
  const left = new Array(n).fill(0);
  const w = JOIN_CHARS.map(COMMON);
  const need = joins.filter((p) => p[2] > 0).sort((a, b) => b[2] - a[2]);
  for (const [i, j, add] of need) {
    const short = add - right[i] - left[j];
    if (short <= 0) continue;
    if (w[i] < w[j]) right[i] += short;
    else if (w[j] < w[i]) left[j] += short;
    else { right[i] += short / 2; left[j] += short / 2; }
  }
  for (let round = 0; round < 2; round++) {
    right.fill(0);
    for (const [i, j, add] of need) right[i] = Math.max(right[i], add - left[j]);
    left.fill(0);
    for (const [i, j, add] of need) left[j] = Math.max(left[j], add - right[i]);
  }
  return { right, left };
}

// rounded up to the next STEP, and never 0 (a font without the glyph may draw it empty)
const up = (v) => Math.max(STEP, Math.ceil(Math.round(v * 1e4) / 1e4 / STEP - 1e-9) * STEP);
const key = (role, cls) => `${role}|${cls}`;
const fmt = (v) => v.toFixed(2);

// extra: { 'role|class': em } added to every character of a style (its joins, see above)
async function measureTheme(page, theme, used, extra = {}) {
  const families = Object.fromEntries(Object.entries(theme.tokens.fonts).map(([r, s]) => [r, familyOf(s)]));
  const out = {};
  for (const role of Object.keys(families)) {
    if (role === "title" && families.title === families.script) continue;
    const family = families[role];
    const mine = used.filter((u) => u.role === role);
    const weights = (cls) => [...new Set(mine.filter((u) => u.cls === cls).map((u) => u.weight))].sort((a, b) => a - b);
    const styles = Object.fromEntries(STYLE_CLASSES.map((cls) => [cls, weights(cls)]));
    if (!styles.roman.length) styles.roman = [400];
    const entry = { family };
    for (const [cls, ws] of Object.entries(styles)) {
      if (!ws.length) continue;
      const faces = ws.map((w) => ({ weight: w, italic: cls === "italic" || cls === "boldItalic" }));
      const jobs = [];
      for (const f of faces) {
        for (const size of SIZES) {
          for (const nums of NUMS) {
            for (const c of MEASURED) {
              if (nums && !/[0-9]/.test(c)) continue;
              if (c === " ") {
                // a lone space collapses: measure it as a no-break space and as the gap in "n n"
                jobs.push({ family, ...f, size, nums, text: "\u00a0", c, k: 1 });
                jobs.push({ family, ...f, size, nums, text: "n n", c, k: 1 }, { family, ...f, size, nums, text: "nn", c, k: -1 });
              } else jobs.push({ family, ...f, size, nums, text: c, c, k: 1 });
            }
          }
          for (const c of "0123456789") jobs.push({ family, ...f, size, nums: TNUM, text: c, c: "tnum", k: 1 });
        }
      }
      const w = await page.evaluate(measureInPage, jobs);
      const adv = {};
      const gap = {};
      const ink = { left: {}, right: {} };
      jobs.forEach((j, i) => {
        const em = w[i].len / j.size;
        if (j.text === "n n" || j.text === "nn") {
          const key = `${j.weight}|${j.italic}|${j.size}|${j.nums}`;
          gap[key] = (gap[key] || 0) + j.k * em;
        } else {
          adv[j.c] = Math.max(adv[j.c] || 0, em);
          if (j.c === " " || j.c === "tnum") return;
          for (const side of ["left", "right"]) ink[side][j.c] = Math.max(ink[side][j.c] || 0, w[i][side] / j.size);
        }
      });
      adv[" "] = Math.max(adv[" "], ...Object.values(gap));
      // In a line a character can take more room than alone: a script joins it to its
      // neighbour, a font kerns a pair apart, or draws a letter narrower at the start of a line.
      // Every pair a name or text can hold (canFollow) is measured, and what it adds is laid on
      // one of its two characters, the rarer, so the common letters stay lean: a swash capital
      // takes its join with the small letter after it, a letter wider in any line takes it
      // itself. A line is then never wider than its letters' widths, pair by pair.
      // Mixed case and capitals text each get their pairs' joins (capitals text its own widths,
      // capsWidths); two capitals side by side in mixed case add capsJoin, the most such a pair adds.
      const mixed = joinPairs(JOIN_BEFORE.mixed);
      const capsOnly = joinPairs(JOIN_BEFORE.caps);
      const ofPair = new Map();
      [...mixed, ...capsOnly].forEach(([i, j]) => ofPair.set(i * JOIN_CHARS.length + j, [i, j]));
      const pairs = [...ofPair.values()];
      const advCaps = { ...adv };
      let capsJoin = 0;
      for (const f of faces) {
        for (const size of JOIN_SIZES) {
          const job = { family, ...f, size };
          const one = await page.evaluate(advancesInPage, { ...job, texts: JOIN_CHARS });
          const two = await page.evaluate(advancesInPage, { ...job, texts: pairs.map(([i, j]) => JOIN_CHARS[i] + JOIN_CHARS[j]) });
          const add = new Map(pairs.map(([i, j], k) => [i * JOIN_CHARS.length + j, (two[k] - one[i] - one[j]) / size]));
          const joins = (list) => list.map(([i, j]) => [i, j, add.get(i * JOIN_CHARS.length + j)]);
          for (const [table, list] of [[adv, mixed], [advCaps, capsOnly]]) {
            const { right, left } = shareJoins(joins(list));
            JOIN_CHARS.forEach((c, i) => { table[c] = Math.max(table[c], one[i] / size + right[i] + left[i]); });
          }
          for (const [i, j, v] of joins(capsOnly)) if (isCapsPair(JOIN_CHARS[i], JOIN_CHARS[j])) capsJoin = Math.max(capsJoin, v);
        }
      }
      const more = extra[key(role, cls)] || 0;
      for (const c of Object.keys(adv)) adv[c] += more;
      for (const c of Object.keys(advCaps)) advCaps[c] += more;
      const classes = {};
      for (const c of MEASURED) (classes[fmt(up(adv[c]))] ||= []).push(c);
      const sorted = Object.fromEntries(Object.entries(classes).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, v]) => [k, v.join("")]));
      // capitals text: only the characters whose width there differs
      const capsClasses = {};
      for (const c of MEASURED) if (fmt(up(advCaps[c])) !== fmt(up(adv[c]))) (capsClasses[fmt(up(advCaps[c]))] ||= []).push(c);
      const capsSorted = Object.fromEntries(Object.entries(capsClasses).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, v]) => [k, v.join("")]));
      // the ink past the advance, rounded up to the next 0.01 em (past 0.002 em: the zoomed box's
      // own pixel grid)
      const overhang = (side) => {
        const cls = {};
        const up01 = (v) => Math.ceil(Math.round(v * 1e4) / 1e2 - 1e-9) / 100;
        for (const c of MEASURED) if (ink[side][c] > 0.002) (cls[fmt(up01(ink[side][c]))] ||= []).push(c);
        return Object.fromEntries(Object.entries(cls).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, v]) => [k, v.join("")]));
      };
      const widest = (chars) => up(Math.max(...Array.from(chars).map((c) => adv[c])));
      entry[cls] = {
        weights: ws,
        em: Number(fmt(widest("abcdefghijklnopqrstuvxyz"))),
        caps: Number(fmt(widest("ABCDEFGHIJKLNOPQRSTUVXYZ"))),
        tnum: Number(fmt(up(adv.tnum))),
        widths: sorted,
        capsWidths: capsSorted,
        capsJoin: capsJoin > 0 ? Number(fmt(up(capsJoin))) : 0,
        left: overhang("left"),
        right: overhang("right"),
      };
    }
    out[role] = entry;
  }
  return out;
}

function source(id, widths) {
  const lines = [
    "// Generated by scripts/font-widths.mjs from the theme's font files: do not edit, run",
    `//   bun scripts/font-widths.mjs ${id}`,
    "// again when a font or a weight the pieces print changes. For each font role and style, every",
    "// character listed under a width (em) is at most that wide, measured in Chromium at the weights",
    "// given, from 2.4 to 44 mm, with the font's own and lining figures, alone and after any other",
    "// character listed (what it adds to the line: a join, a kerning pair); capsWidths are capitals",
    "// text's own where they differ, capsJoin what two capitals side by side add in mixed case; tnum",
    "// is a tabular figure's width; left and right list the characters whose ink reaches past the start or the advance,",
    "// by how far (see src/engine/core/fontWidths.js).",
    "export default {",
  ];
  for (const [role, e] of Object.entries(widths)) {
    lines.push(`  ${role}: {`, `    family: ${JSON.stringify(e.family)},`);
    for (const cls of STYLE_CLASSES) {
      const s = e[cls];
      if (!s) continue;
      lines.push(`    ${cls}: {`, `      weights: ${JSON.stringify(s.weights)},`, `      em: ${s.em},`, `      caps: ${s.caps},`, `      tnum: ${s.tnum},`, "      widths: {");
      for (const [k, v] of Object.entries(s.widths)) lines.push(`        "${k}": ${JSON.stringify(v)},`);
      lines.push("      },");
      lines.push("      capsWidths: {");
      for (const [k, v] of Object.entries(s.capsWidths || {})) lines.push(`        "${k}": ${JSON.stringify(v)},`);
      lines.push("      },", `      capsJoin: ${s.capsJoin || 0},`);
      for (const side of ["left", "right"]) {
        lines.push(`      ${side}: {`);
        for (const [k, v] of Object.entries(s[side] || {})) lines.push(`        "${k}": ${JSON.stringify(v)},`);
        lines.push("      },");
      }
      lines.push("    },");
    }
    lines.push("  },");
  }
  lines.push("};", "");
  return lines.join("\n");
}

// Every line the pieces print, estimated with the widths against Chromium: the worst cases.
async function check(page, theme, used, widths) {
  const metrics = fittedMetrics(widths);
  const seen = new Map();
  for (const u of used) {
    if (!u.text.trim()) continue;
    const key = [u.role, u.family, u.weight, u.italic, u.nums, u.size, u.ls, u.text].join("|");
    if (!seen.has(key)) seen.set(key, u);
  }
  // names from elsewhere, accents, capitals and degrees and all, in every style the pieces print:
  // as typed and in capitals (a name typed in capitals, or a style that prints capitals)
  const styles = new Map();
  for (const u of used) {
    const key = [u.role, u.family, u.weight, u.italic].join("|");
    if (!styles.has(key)) styles.set(key, u);
  }
  const random = randomNames(150);
  for (const u of styles.values()) {
    for (const t of [...NAMES, ...random]) {
      for (const text of new Set([t, t.toLocaleUpperCase("id")])) seen.set([u.role, u.family, u.weight, u.italic, "names", text].join("|"), { ...u, nums: "", text });
    }
  }
  const lines = [...seen.values()];
  // the lines in more than one style, whole: estimated as the layout does (the text's own runs as
  // one line, each tspan apart), measured as Chromium draws the <text>
  const roles = rolesByFamily(theme.tokens.fonts);
  const multi = new Map();
  for (const r of used.runs || []) {
    if (!r.runs.every((x) => roles[x.family])) continue;
    multi.set(r.markup, r);
  }
  for (const r of multi.values()) lines.push({ markup: r.markup, runs: r.runs, text: r.runs.map((x) => x.text).join(""), role: "line", weight: "", italic: false });
  const real = await page.evaluate(measureInPage, lines);
  const est1 = (text, st, role) => {
    const caps = text === text.toLocaleUpperCase("id") && /\p{Lu}/u.test(text);
    return textWidth(text, { size: st.size, font: role, caps, ls: st.ls, metrics, italic: st.italic, weight: st.weight, nums: st.nums });
  };
  const rows = lines.map((u, i) => {
    let est;
    if (u.markup) {
      const own = u.runs.filter((x) => x.own);
      est = (own.length ? est1(own.map((x) => x.text).join("").trim(), own[0], roles[own[0].family][0]) : 0) +
        u.runs.filter((x) => !x.own).reduce((a, x) => a + est1(x.text.trim(), x, roles[x.family][0]), 0);
    } else est = est1(u.text, u, u.role);
    // the line's box, as the print check measures it: its ink past the advance included
    const w = Math.max(real[i].len, real[i].box);
    return { ...u, est, real: w, r: est / w };
  });
  // ordinary names: the median over in each style
  const sameStyle = (a, b) => a.role === b.role && a.family === b.family && a.weight === b.weight && a.italic === b.italic;
  const sizeOf = (u) => {
    const sizes = used.filter((x) => sameStyle(x, u) && x.text.trim()).map((x) => x.size).sort((a, b) => a - b);
    return sizes.length ? sizes[Math.floor((sizes.length - 1) / 2)] : 10;
  };
  const plain = [...styles.values()].flatMap((u) => ORDINARY.map((text) => ({ ...u, size: sizeOf(u), ls: 0, nums: "", text })));
  const plainReal = await page.evaluate(measureInPage, plain);
  const wide = [];
  const medians = [];
  for (const u of styles.values()) {
    const over = plain.flatMap((x, i) => (sameStyle(x, u) ? [est1(x.text, x, x.role) / Math.max(plainReal[i].len, plainReal[i].box) - 1] : [])).sort((a, b) => a - b);
    const mid = over.length % 2 ? over[(over.length - 1) / 2] : (over[over.length / 2 - 1] + over[over.length / 2]) / 2;
    medians.push(`${u.role} ${u.weight}${u.italic ? "i" : ""} ${(mid * 100).toFixed(1)} % at ${sizeOf(u)} mm`);
    if (mid > MAX_MEDIAN_OVER) wide.push({ ...u, median: mid });
  }
  const pairs = (await joinLines(page, used, metrics)).map((x) => ({ ...x, r: x.est / x.real }));
  const under = [...rows, ...pairs].filter((x) => x.est < x.real - 1e-3);
  const long = rows.filter((x) => x.text.length >= 24);
  const pct = (v) => `${((v - 1) * 100).toFixed(1)} %`;
  const worst = [...rows].sort((a, b) => a.r - b.r)[0];
  // the pairs: the most any line can print past its estimate, per character
  const perChar = (x) => (x.real - x.est) / (Array.from(x.text).length * x.size);
  const worstPair = [...pairs].sort((a, b) => perChar(b) - perChar(a))[0];
  console.log(`${theme.id}: ${rows.length} lines (${rows.filter((x) => x.markup).length} in more than one style); tightest ${pct(worst.r)} over ("${worst.text.slice(0, 30)}", ${worst.role} ${worst.weight}${worst.italic ? "i" : ""})` +
    (long.length ? `; long lines ${pct(Math.min(...long.map((x) => x.r)))} to ${pct(Math.max(...long.map((x) => x.r)))} over` : "") +
    (worstPair ? `; any line the pairs make: at most ${perChar(worstPair).toFixed(4)} em a character past its estimate (${worstPair.role} ${worstPair.weight}${worstPair.italic ? "i" : ""}, "${worstPair.text.slice(0, 12)}")` : ""));
  console.log(`  ordinary names, median over: ${medians.join(", ")}`);
  for (const x of wide) console.log(`  TOO WIDE ${x.role} ${x.weight}${x.italic ? "i" : ""}: ordinary names ${(x.median * 100).toFixed(1)} % over (median), more than ${MAX_MEDIAN_OVER * 100} %`);
  for (const x of under) console.log(`  UNDER ${x.pairs ? `pairs (${x.pairs}) ` : ""}${x.role} ${x.weight}${x.italic ? "i" : ""} ${x.size} "${x.text.slice(0, 40)}": est ${x.est.toFixed(3)} < real ${x.real.toFixed(3)}`);
  return { under, wide };
}

const themes = listThemes().filter((t) => !ids.length || ids.includes(t.id));
if (!themes.length) {
  console.error(`No theme ${ids.join(", ")}`);
  process.exit(1);
}
const dir = await fs.mkdtemp(path.join(os.tmpdir(), "font-widths-"));
const browser = await chromium.launch();
let bad = 0;
let tooWide = 0;
try {
  for (const theme of themes) {
    const css = pathToFileURL(path.join(root, "public", "themes", theme.id, "fonts.css")).href;
    const html = path.join(dir, `${theme.id}.html`);
    await fs.writeFile(html, `<!doctype html><link rel="stylesheet" href="${css}"><svg id="s" width="400mm" height="300mm" viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg"></svg>` +
      `<svg id="z" width="400mm" height="300mm" viewBox="0 0 40 30" xmlns="http://www.w3.org/2000/svg"></svg>`);
    const page = await browser.newPage();
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(async () => {
      const bad = [];
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => bad.push(f.family))));
      if (bad.length) throw new Error(`fonts that did not load: ${bad.join(", ")}`);
      await document.fonts.ready;
    });
    const used = await printedStyles(theme);
    const file = path.join(root, "src", "themes", theme.id, "widths.js");
    let under;
    let wide;
    if (checkOnly) ({ under, wide } = await check(page, theme, used, (await import(pathToFileURL(file).href)).default));
    else {
      const extra = {};
      for (let round = 0; ; round++) {
        const widths = await measureTheme(page, theme, used, extra);
        ({ under, wide } = await check(page, theme, used, widths));
        if (!under.length || round === 3) {
          await fs.writeFile(file, source(theme.id, widths));
          console.log(`wrote ${path.relative(root, file)}`);
          break;
        }
        // the allowance per character that clears the style's widest line, and a STEP more for
        // lines the fixtures do not print, then measure again
        const was = { ...extra };
        for (const x of under) {
          const k = key(x.role, styleClass(x.italic, x.weight));
          const n = Array.from(x.text).length;
          extra[k] = Math.max(extra[k] || 0, (was[k] || 0) + (x.real - x.est) / (n * x.size) + STEP);
        }
        console.log(`  measuring again with ${Object.entries(extra).map(([k, v]) => `${k} +${v.toFixed(4)} em`).join(", ")}`);
      }
    }
    bad += under.length;
    tooWide += wide.length;
    await page.close();
  }
} finally {
  await browser.close();
  await fs.rm(dir, { recursive: true, force: true });
}
if (bad) console.error(`${bad} lines are estimated narrower than they print`);
if (tooWide) console.error(`${tooWide} styles estimate ordinary names more than ${MAX_MEDIAN_OVER * 100} % too wide (median)`);
if (bad || tooWide) process.exit(1);
