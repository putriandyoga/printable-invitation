// Ported from studio/test/date-night.test.js: the cases that need a browser, an export or the
// reference PDFs, with their assertions and limits unchanged. The engine-only cases are in
// src/themes/sunflower/pieces/date-night.test.js.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startStudio } from "./helpers.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

let srv;
before(async () => {
  srv = await startStudio();
});
after(async () => {
  if (srv) await srv.close();
});

test("parity: sign, labels and 2 sheets match date-night-cards.html", { timeout: 240000, skip: parityReady }, async () => {
  const id = await createProject(srv, putriYoga());
  const studio = await studioPdf(srv, id, { pieceId: "date-night", paper: "a4-landscape", options: { sheets: 2, sign: true, labels: true } });
  const reference = await referencePdf("date-night-cards.html", {
    setup: async (page) => {
      await page.fill("#pgs", "2");
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
    },
  });
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference);
  console.log(`date-night parity: worst ${(cmp.worst * 100).toFixed(3)}% over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [4, 4]);
  assert.ok(cmp.ink[3] > 0.02, "a card sheet looks blank");
  assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});
