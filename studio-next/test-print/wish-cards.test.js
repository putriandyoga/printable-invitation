// Ported from studio/test/wish-cards.test.js: the cases that need a browser, an export or the
// reference PDFs, with their assertions and limits unchanged. The engine-only cases are in
// src/themes/sunflower/pieces/wish-cards.test.js.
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

test("parity: 3 sheets and the sign match wish-cards.html", { timeout: 240000, skip: parityReady }, async () => {
  const id = await createProject(srv, putriYoga());
  const studio = await studioPdf(srv, id, { pieceId: "wish-cards", paper: "a4-landscape", options: { sheets: 3, sign: true } });
  const reference = await referencePdf("wish-cards.html", {
    setup: async (page) => {
      await page.fill("#pgs", "3");
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
    },
  });
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference);
  console.log(`wish-cards parity: worst ${(cmp.worst * 100).toFixed(3)}% over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [4, 4]);
  assert.ok(cmp.ink[1] > 0.02, "a card sheet looks blank");
  assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});
