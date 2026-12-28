// Ported from studio/test/keepsake-props-gold.test.js: the cases that need a browser, an export or the
// reference PDFs, with their assertions and limits unchanged. The engine-only cases are in
// src/themes/sunflower/pieces/keepsake-props-gold.test.js.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { baseOf, startStudio } from "./helpers.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

const islamicProject = (over = {}) => putriYoga({ islamic: true, ...over });

let srv;
before(async () => {
  srv = await startStudio({ ghostscript: false });
});
after(async () => {
  if (srv) await srv.close();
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
    await page.goto(`${baseOf(srv)}/print/${id}/keepsake-props-gold?paper=a4`);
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
