/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- ported from the old studio's node:test cases, which are untyped
import { test } from "vitest";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as flora from "./flora.js";

const dir = path.join(process.cwd(), "public", "themes", "sunflower");
const css = fs.readFileSync(path.join(dir, "fonts.css"), "utf8");
const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => {
  const b = m[1];
  const get = (k: string) => (b.match(new RegExp(k + ":\\s*([^;]+);")) || [])[1];
  return { family: get("font-family").replace(/"/g, ""), style: get("font-style"), weight: +get("font-weight"), src: (b.match(/url\("([^"]+)"\)/) || [])[1], range: get("unicode-range") };
});

test("SYMBOLS has the six symbols and sunflower colours", () => {
  for (const id of ["sf", "dz", "leaf", "heart", "star", "bfly"]) assert.ok(flora.SYMBOLS.includes(`id="${id}"`), id);
  assert.ok(flora.SYMBOLS.includes("#F4B731") && flora.SYMBOLS.includes("#FFDB3D"));
  assert.ok(flora.SYMBOLS.startsWith("<defs>") && flora.SYMBOLS.endsWith("</defs>"));
});

test("bouquet follows the recipe", () => {
  const s = flora.bouquet(0, 0, 100);
  assert.equal(s.match(/<use href="#leaf"/g).length, 3);
  assert.equal(s.match(/<use href="#sf"/g).length, 3);
  assert.equal(s.match(/<use href="#dz"/g).length, 2);
  assert.ok(s.includes('<use href="#leaf" x="46" y="2" width="34" height="23.8" transform="rotate(25 63 13.9)"/>'));
  assert.ok(s.includes('<use href="#sf" x="48" y="30" width="38" height="38"/>'));
  assert.ok(s.includes('<use href="#dz" x="36" y="70" width="15" height="15"/>'));
  assert.ok(flora.bouquet(5, 6, 50, { sx: -1, sy: 1 }).startsWith('<g transform="translate(5 6) scale(-1 1)">'));
});

test("corners places four bouquets mirrored", () => {
  const s = flora.corners(297, 210, 56);
  assert.equal((s.match(/<g transform/g) || []).length, 4);
  assert.ok(s.includes("translate(290.5 203.5) scale(-1 -1)"));
  assert.equal((flora.corners(297, 210, 56, "tl").match(/<g transform/g) || []).length, 1);
});

test("frame, divider, seal, cutMarks", () => {
  const fr = flora.frame(297, 210, 16);
  assert.ok(fr.includes('stroke-dasharray=".9 .7"') && fr.includes('width="265"'));
  assert.ok(flora.divider(148.5, 152, 40).includes('href="#sf"'));
  const se = flora.seal(148.5, 80, 38, ["P", "Y"], true);
  assert.ok(se.includes("stroke-dasharray") && se.includes("P"));
  assert.ok(!flora.seal(0, 0, 38, ["P", "Y"], false).includes("stroke-dasharray"));
  assert.ok(flora.cutMarks(297, 210, 3, 3).includes("M99 0V5"));
});

test("names and seal escape strings", () => {
  const n = flora.names(10, 10, 6, "A<b", "C&D", { amp: 7, ls: 0.6 });
  assert.ok(n.includes("A&lt;b") && n.includes("C&amp;D") && !n.includes("<b"));
  assert.ok(flora.seal(0, 0, 38, ["<x", "y"]).includes("&lt;x"));
});

test("bouquetHtml mirrors fillBouquets", () => {
  for (const sz of ["xxs", "xs", "sm", "md"]) assert.ok(flora.bouquetHtml(sz).includes(`class="bq ${sz}"`));
  const h = flora.bouquetHtml("sm");
  assert.equal(h.match(/<svg class="sf /g).length, 3);
  assert.ok(h.includes('class="lf a"'));
  assert.throws(() => flora.bouquetHtml("huge"));
});

const need = [
  ["Cormorant Garamond", "normal", [500, 600, 700]], ["Cormorant Garamond", "italic", [500, 600]],
  ["Playfair Display", "normal", [500, 600, 700]], ["Playfair Display", "italic", [500]],
  ["Dancing Script", "normal", [500, 600, 700]], ["DM Sans", "normal", [400, 500, 600, 700]],
  ["Caveat", "normal", [500, 700]], ["Amiri", "normal", [400, 700]],
  ["Bodoni Moda", "normal", [400, 500]], ["Bodoni Moda", "italic", [400]],
  ["Jost", "normal", [300, 400]],
];
test("every needed font face is declared with latin and latin-ext", () => {
  for (const [fam, style, ws] of need) for (const w of ws) {
    const f = faces.filter((x) => x.family === fam && x.style === style && x.weight === w);
    assert.ok(f.length >= 2, `${fam} ${style} ${w}`);
  }
  assert.ok(faces.some((x) => x.family === "Amiri" && /U\+06/.test(x.range)), "Amiri arabic");
});
test("every referenced woff2 exists, no remote urls", () => {
  assert.ok(!/https?:/.test(css.replace(/\/\*[\s\S]*?\*\//g, "")));
  for (const f of faces) assert.ok(fs.existsSync(path.join(dir, f.src)), f.src);
});
