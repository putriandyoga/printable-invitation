/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- ported from the old studio's node:test cases, which are untyped
import { test } from "vitest";
import assert from "node:assert/strict";
import { pack } from "./pack.js";

// Sizes and default counts of the keepsake set's packed pieces (no booklets, no liner).
const SIZES = [
  ["invitation", 127, 178, 1], ["saveDate", 105, 148, 1], ["loveStory", 148, 105, 1], ["details", 127, 178, 1],
  ["order", 99, 210, 1], ["rsvp", 127, 89, 1], ["venue", 105, 148, 1], ["letter", 148, 105, 1],
  ["promise", 99, 210, 1], ["thanks", 105, 105, 1], ["quote", 100, 100, 1], ["monogram", 80, 80, 1],
  ["bride", 90, 50, 1], ["groom", 90, 50, 1], ["menu", 99, 210, 1], ["polaroid", 88, 107, 1],
  ["archFrame", 90, 120, 1], ["cameo", 80, 100, 1], ["favorTag", 50, 90, 4], ["bookmark", 50, 180, 1],
  ["sticker", 32, 32, 20],
];
const flat = () => SIZES.flatMap(([key, w, h, n]) => Array.from({ length: n }, () => ({ key, w, h })));

test("pack: default keepsake counts on F4 fill 6 pages", () => {
  const pages = pack(flat(), 205, 320, 4, false);
  assert.equal(pages.length, 6);
  const placed = pages.reduce((n, p) => n + p.items.length, 0);
  assert.equal(placed, flat().length);
});

test("pack: pieces stay inside the area and never overlap", () => {
  for (const rotate of [false, true]) {
    const pages = pack(flat(), 205, 320, 4, rotate);
    for (const pg of pages) {
      for (const a of pg.items) {
        assert.ok(a.x >= -0.01 && a.y >= -0.01 && a.x + a.w <= 205.01 && a.y + a.h <= 320.01);
        for (const b of pg.items) {
          if (a === b) continue;
          const apart = a.x + a.w + 4 <= b.x + 0.01 || b.x + b.w + 4 <= a.x + 0.01 || a.y + a.h + 4 <= b.y + 0.01 || b.y + b.h + 4 <= a.y + 0.01;
          assert.ok(apart, "pieces overlap or sit closer than the gap");
        }
      }
      assert.ok(pg.dx >= 0);
      assert.equal(pg.dy, 0);
    }
  }
});

test("pack: a piece too big for the area is skipped", () => {
  assert.deepEqual(pack([{ key: "x", w: 300, h: 10 }], 205, 320, 4, false), []);
  const pages = pack([{ key: "x", w: 300, h: 10 }], 205, 320, 4, true);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].items[0].rot, true);
});
