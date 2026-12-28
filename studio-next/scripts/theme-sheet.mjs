// Screenshots a theme: the first page of every piece, labelled, in docs/theme-sheets/<id>.png, and
// the theme's card in the studio, public/themes/<id>/preview.png (from the invitation front).
//   bun scripts/theme-sheet.mjs <id> [--preview] [--no-build]
// Builds the studio first (--no-build reuses the last build) and runs it on a temporary data folder.
// Sunflower keeps its preview.png unless --preview is given.
import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { appRoot, baseOf, startStudio } from "../test-print/helpers.js";
import { createCouple, putriFixture } from "../test-print/themeFixtures.js";

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith("--"));
const wantPreview = args.includes("--preview") || id !== "sunflower";
if (!id) {
  console.error("Usage: bun scripts/theme-sheet.mjs <id> [--preview] [--no-build]");
  process.exit(1);
}

if (!args.includes("--no-build")) {
  const built = spawnSync(process.execPath, [path.join(appRoot, "node_modules", "next", "dist", "bin", "next"), "build"], { cwd: appRoot, stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
  if (built.status !== 0) process.exit(built.status ?? 1);
}

const PX = 96 / 25.4;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const data = (png) => `data:image/png;base64,${png.toString("base64")}`;

async function printed(browser, srv, couple, piece, scale) {
  const page = await browser.newPage({ deviceScaleFactor: scale });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${baseOf(srv)}/print/${couple}/${piece.id}?bleed=0`);
  await page.waitForFunction(() => window.__printReady || typeof window.__printError === "string", null, { timeout: 60000 });
  const failure = await page.evaluate(() => window.__printError);
  if (failure || errors.length) throw new Error(`${piece.id}: ${failure || errors.join("; ")}`);
  return page;
}

// The first page of a piece as a PNG, scaled so its long side is about `long` pixels.
async function shoot(browser, srv, couple, piece, long = 900) {
  const probe = await printed(browser, srv, couple, piece, 1);
  const box = await probe.locator("#out .page").first().boundingBox();
  await probe.close();
  const page = await printed(browser, srv, couple, piece, Math.min(2, long / Math.max(box.width, box.height)));
  const png = await page.locator("#out .page").first().screenshot();
  await page.close();
  return png;
}

// The invitation front: the first card of a core invitation's sheet, else the whole first page.
async function front(browser, srv, couple, piece) {
  const page = await printed(browser, srv, couple, piece, 2);
  const first = page.locator("#out .page").first();
  const box = await first.boundingBox();
  const at = await first.evaluate((el) => {
    const m = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)/.exec(el.querySelector('[data-card="0"]')?.getAttribute("transform") || "");
    return m ? [Number(m[1]), Number(m[2])] : null;
  });
  const png = piece.core && at
    ? await page.screenshot({ clip: { x: box.x + at[0] * PX, y: box.y + at[1] * PX, width: 148 * PX, height: 210 * PX } })
    : await first.screenshot();
  await page.close();
  return png;
}

async function compose(browser, html, width, height, out) {
  const page = await browser.newPage({ viewport: { width, height: height || 800 } });
  await page.setContent(html);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await fs.mkdir(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, fullPage: !height });
  await page.close();
}

const srv = await startStudio({ ghostscript: false });
let browser;
try {
  browser = await chromium.launch();
  const theme = (await (await fetch(baseOf(srv) + "/api/themes")).json()).find((t) => t.id === id);
  if (!theme) throw new Error(`No theme ${id} in the build`);
  const couple = await createCouple(srv, id, putriFixture("id"), { photo: true });

  const cells = [];
  for (const piece of theme.pieces) {
    const png = await shoot(browser, srv, couple, piece);
    cells.push(`<figure><div><img src="${data(png)}"></div><figcaption>${esc(piece.name)}</figcaption></figure>`);
  }
  const sheet = path.join(appRoot, "docs", "theme-sheets", `${id}.png`);
  await compose(browser, `<!doctype html><style>
body { margin: 0; padding: 40px; background: #b9b7b2; font: 24px system-ui, sans-serif; color: #1f1f1f; width: 2320px; }
h1 { font-size: 40px; margin: 0 0 32px; }
main { display: grid; grid-template-columns: repeat(4, 1fr); gap: 40px 32px; }
figure { margin: 0; } figure div { height: 560px; display: flex; align-items: center; justify-content: center; }
img { max-width: 100%; max-height: 100%; box-shadow: 0 3px 14px #0004; }
figcaption { text-align: center; margin-top: 12px; }
</style><h1>${esc(theme.name)}</h1><main>${cells.join("")}</main>`, 2400, 0, sheet);
  console.log(`Wrote ${path.relative(appRoot, sheet)} (${cells.length} pieces)`);

  if (wantPreview) {
    const invitation = theme.pieces.find((p) => p.core && p.kind === "invitation") || theme.pieces.find((p) => p.kind === "invitation");
    if (!invitation) throw new Error(`${theme.name} has no invitation to preview`);
    const png = await front(browser, srv, couple, invitation);
    const { paper, accent2 } = theme.tokens.palette;
    const preview = path.join(appRoot, "public", "themes", id, "preview.png");
    await compose(browser, `<!doctype html><style>
body { margin: 0; width: 800px; height: 533px; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, ${esc(accent2)} 45%, ${esc(paper)}); }
img { max-width: 720px; max-height: 485px; box-shadow: 0 6px 22px #0003; }
</style><img src="${data(png)}">`, 800, 533, preview);
    console.log(`Wrote ${path.relative(appRoot, preview)}`);
  }
} finally {
  if (browser) await browser.close();
  await srv.close();
}
