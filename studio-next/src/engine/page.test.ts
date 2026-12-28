/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- ported from the old studio's node:test cases, which are untyped
import { test } from "vitest";
import assert from "node:assert/strict";
import { frame } from "./page.js";

test("frame without bleed returns the page unchanged", () => {
  const page = { w: 148, h: 210, svg: "<svg/>" };
  assert.deepEqual(frame(page, { bleed: false }), page);
});

test("frame with bleed adds 16 mm and 8 crop-mark lines", () => {
  const out = frame({ w: 148, h: 210, svg: "" }, { bleed: true });
  assert.equal(out.w, 164);
  assert.equal(out.h, 226);
  assert.ok(out.svg.includes('width="164mm"') && out.svg.includes('height="226mm"'));
  assert.equal((out.svg.match(/<line /g) || []).length, 8);
  assert.ok(out.svg.includes('stroke="#000"') && out.svg.includes('stroke-width="0.0882"'));
});

test("frame fills trim + 3 mm with the bleed colour and offsets content by 8 mm", () => {
  const out = frame({ w: 148, h: 210, svg: "<svg>X</svg>", bleedColor: "#542B2B" }, { bleed: true });
  assert.ok(out.svg.includes('x="5" y="5" width="154" height="216" fill="#542B2B"'));
  assert.ok(out.svg.includes('translate(8 8)'));
  const white = frame({ w: 10, h: 10, svg: "" }, { bleed: true });
  assert.ok(white.svg.includes('fill="#ffffff"'));
});

test("crop marks start 1 mm outside the bleed, 4 mm long", () => {
  const out = frame({ w: 148, h: 210, svg: "" }, { bleed: true });
  // top-left trim corner is at (8,8); horizontal mark spans x 0..4 at y=8, vertical spans y 0..4 at x=8
  assert.ok(out.svg.includes('x1="0" y1="8" x2="4" y2="8"'));
  assert.ok(out.svg.includes('x1="8" y1="0" x2="8" y2="4"'));
  // bottom-right trim corner is at (156,218)
  assert.ok(out.svg.includes('x1="160" y1="218" x2="164" y2="218"'));
  assert.ok(out.svg.includes('x1="156" y1="222" x2="156" y2="226"'));
});

test("frame on an HTML page with bleed adds 16 mm, crop marks and puts the page at 8 mm", () => {
  const out = frame({ w: 100, h: 50, html: "<p>x</p>" }, { bleed: true });
  assert.equal(out.w, 116);
  assert.equal(out.h, 66);
  assert.equal(out.svg, undefined);
  assert.ok(out.html.includes("<svg"), "has the crop-mark svg");
  assert.equal((out.html.match(/<line /g) || []).length, 8);
  assert.ok(out.html.includes('x1="0" y1="8" x2="4" y2="8"'));
  assert.ok(/left:8mm; top:8mm;[^"]*"><p>x<\/p><\/div>/.test(out.html), out.html);
  assert.ok(out.html.includes("width:100mm; height:50mm"));
});

test("frame on an HTML page fills trim + 3 mm with the bleed colour", () => {
  const out = frame({ w: 100, h: 50, html: "", bleedColor: "#542B2B" }, { bleed: true });
  assert.ok(out.html.includes("left:5mm; top:5mm; width:106mm; height:56mm; background:#542B2B"), out.html);
});

test("frame on an HTML page without bleed returns it unchanged", () => {
  const page = { w: 100, h: 50, html: "<p>x</p>" };
  assert.equal(frame(page, { bleed: false }), page);
});
