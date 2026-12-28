// Ported from studio/test/guest-book.test.js: the cases that need a browser, an export or the
// reference PDFs, with their assertions and limits unchanged. The engine-only cases are in
// src/themes/sunflower/pieces/guest-book.test.js.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startStudio } from "./helpers.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

const STYLES = ["new", "minimalist", "journal", "prompts", "signin", "table"];

let srv;
before(async () => {
  srv = await startStudio();
});
after(async () => {
  if (srv) await srv.close();
});

const SOURCES = Object.fromEntries(STYLES.map((s) => [s, `guest-book-${s}.html`]));
for (const style of STYLES) {
  test(`parity: ${style} matches ${SOURCES[style]} (2 inside pages)`, { timeout: 240000, skip: parityReady }, async () => {
    const id = await createProject(srv, putriYoga());
    const studio = await studioPdf(srv, id, { pieceId: "guest-book", paper: "a4-landscape", options: { style, pages: 2 } });
    const reference = await referencePdf(SOURCES[style], {
      setup: async (page) => {
        await page.fill("#pgs", "2");
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
      },
    });
    assert.deepEqual(reference.blocked, []);
    const cmp = await comparePdfs(studio, reference);
    console.log(`guest-book ${style} parity: worst ${(cmp.worst * 100).toFixed(3)}% over pages ${cmp.pages.join(" vs ")}`);
    assert.deepEqual(cmp.pages, [4, 4]);
    assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
  });
}
