// Measures a theme's fonts in Chromium and writes src/themes/<id>/widths.js: for each font role,
// the advance of every character (fontWidths.js MEASURED) in each style the theme's core pieces
// print, rounded up to the next 0.01 em and grouped by width. Then it checks the estimates against
// every line those pieces print: no line may be estimated narrower than Chromium draws it. A style
// whose lines print wider than their letters (a script's joins and contextual forms) gets the
// smallest even allowance per character that clears them, and is measured again.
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
import { sampleProject } from "../src/engine/fixtures.js";
import { resolveTexts } from "../src/engine/project.js";
import { optionsWithDefaults } from "../src/engine/options.js";
import { textWidth } from "../src/engine/core/fitText.js";
import { MEASURED, STEP, STYLE_CLASSES, familyOf, fittedMetrics, rolesByFamily, styleClass, textStyles } from "../src/engine/core/fontWidths.js";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const ids = args.filter((a) => !a.startsWith("--"));
// print sizes in mm (the svg's user units): a font with an optical size axis is wider when small
const SIZES = [2.4, 3, 4, 5.5, 8, 12, 18, 28, 44];
// the figures the widths cover; tabular figures get a width of their own (tnum)
const NUMS = ["", "lining-nums"];
const TNUM = "lining-nums tabular-nums";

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
  return [sampleProject({ lang: "id" }), photos(sampleProject({ lang: "en", map: "map.png", qr: "qr.png" })), photos(long), photos(longEn)];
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

// Every text style the theme's core pieces print: { role, cls, weight, italic, nums, size, ls, text }.
async function printedStyles(theme) {
  const roles = rolesByFamily(theme.tokens.fonts);
  const out = [];
  for (const piece of theme.pieces.filter((p) => p.core)) {
    for (const project of fixtures()) {
      for (const v of variants(piece)) {
        const paper = piece.papers.find((p) => p.id === piece.defaultPaper) || piece.papers[0];
        const res = await piece.render({
          project, texts: resolveTexts(theme.texts, project.lang, project.texts), options: optionsWithDefaults(piece, v),
          paper, lang: project.lang, theme, assetUrl: (f) => `/files/x/${f}`,
        });
        for (const page of res.pages || []) {
          for (const st of textStyles(page.svg || "")) {
            for (const role of roles[st.family] || []) out.push({ ...st, role, cls: styleClass(st.italic, st.weight) });
          }
        }
      }
    }
  }
  return out;
}

// Runs jobs ({ family, weight, italic, nums, size, ls, text }) in the page: for each, its advance
// (getComputedTextLength), its box's width (getBBox, which takes in ink that reaches past the
// advance: an italic's or a swash's overhang) and how far that ink reaches left of the start and
// right of the advance, all in mm.
function measureInPage(jobs) {
  const make = (svg, j) => {
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("x", "0");
    t.setAttribute("y", "10");
    t.setAttribute("font-family", j.family);
    t.setAttribute("font-size", String(j.size));
    t.setAttribute("font-weight", String(j.weight));
    if (j.italic) t.setAttribute("font-style", "italic");
    if (j.ls) t.setAttribute("letter-spacing", String(j.ls));
    if (j.nums) t.setAttribute("style", `font-variant-numeric:${j.nums}`);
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
      const more = extra[key(role, cls)] || 0;
      for (const c of Object.keys(adv)) adv[c] += more;
      const classes = {};
      for (const c of MEASURED) (classes[fmt(up(adv[c]))] ||= []).push(c);
      const sorted = Object.fromEntries(Object.entries(classes).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, v]) => [k, v.join("")]));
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
    "// given, from 2.4 to 44 mm, with the font's own and lining figures; tnum is a tabular figure's",
    "// width; left and right list the characters whose ink reaches past the start or the advance,",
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
  const lines = [...seen.values()];
  const real = await page.evaluate(measureInPage, lines);
  const rows = lines.map((u, i) => {
    const caps = u.text === u.text.toLocaleUpperCase("id") && /\p{Lu}/u.test(u.text);
    const est = textWidth(u.text, { size: u.size, font: u.role, caps, ls: u.ls, metrics, italic: u.italic, weight: u.weight, nums: u.nums });
    // the line's box, as the print check measures it: its ink past the advance included
    const w = Math.max(real[i].len, real[i].box);
    return { ...u, est, real: w, r: est / w };
  });
  const under = rows.filter((x) => x.est < x.real - 1e-3);
  const long = rows.filter((x) => x.text.length >= 24);
  const pct = (v) => `${((v - 1) * 100).toFixed(1)} %`;
  const worst = [...rows].sort((a, b) => a.r - b.r)[0];
  console.log(`${theme.id}: ${rows.length} lines; tightest ${pct(worst.r)} over ("${worst.text.slice(0, 30)}", ${worst.role} ${worst.weight}${worst.italic ? "i" : ""})` +
    (long.length ? `; long lines ${pct(Math.min(...long.map((x) => x.r)))} to ${pct(Math.max(...long.map((x) => x.r)))} over` : ""));
  for (const x of under) console.log(`  UNDER ${x.role} ${x.weight}${x.italic ? "i" : ""} ${x.size} "${x.text}": est ${x.est.toFixed(3)} < real ${x.real.toFixed(3)}`);
  return under;
}

const themes = listThemes().filter((t) => !ids.length || ids.includes(t.id));
if (!themes.length) {
  console.error(`No theme ${ids.join(", ")}`);
  process.exit(1);
}
const dir = await fs.mkdtemp(path.join(os.tmpdir(), "font-widths-"));
const browser = await chromium.launch();
let bad = 0;
try {
  for (const theme of themes) {
    const css = pathToFileURL(path.join(root, "public", "themes", theme.id, "fonts.css")).href;
    const html = path.join(dir, `${theme.id}.html`);
    await fs.writeFile(html, `<!doctype html><link rel="stylesheet" href="${css}"><svg id="s" width="400mm" height="300mm" viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg"></svg>` +
      `<svg id="z" width="400mm" height="300mm" viewBox="0 0 40 30" xmlns="http://www.w3.org/2000/svg"></svg>`);
    const page = await browser.newPage();
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(async () => {
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
      await document.fonts.ready;
    });
    const used = await printedStyles(theme);
    const file = path.join(root, "src", "themes", theme.id, "widths.js");
    let under;
    if (checkOnly) under = await check(page, theme, used, (await import(pathToFileURL(file).href)).default);
    else {
      const extra = {};
      for (let round = 0; ; round++) {
        const widths = await measureTheme(page, theme, used, extra);
        under = await check(page, theme, used, widths);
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
    await page.close();
  }
} finally {
  await browser.close();
  await fs.rm(dir, { recursive: true, force: true });
}
if (bad) {
  console.error(`${bad} lines are estimated narrower than they print`);
  process.exit(1);
}
