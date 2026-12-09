import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { chromium } from "playwright";
import { startServer } from "../server/http.js";
import { makeProject, exportReq, baseOf, J, repoRoot } from "./helpers.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const realThemes = path.join(here, "..", "themes");
const miniThemes = path.join(here, "fixtures", "themes");
const MM = 72 / 25.4;

let dataDir, real, mini, tmp;

before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-export-"));
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "studio-parity-"));
  real = await startServer({ port: 0, dataDir, themesDir: realThemes, onThemeErrors: () => {} });
  mini = await startServer({ port: 0, dataDir: path.join(dataDir, "mini"), themesDir: miniThemes, onThemeErrors: () => {} });
});
after(async () => {
  await real.close();
  await mini.close();
  await fs.rm(dataDir, { recursive: true, force: true });
  await fs.rm(tmp, { recursive: true, force: true });
});

test("keepsake set on F4 exports 9 pages of 609.45 x 935.43 pt", { timeout: 120000 }, async () => {
  const id = await makeProject(real, "sunflower", true);
  const r = await exportReq(real, id, { pieceId: "keepsake-set", paper: "f4", bleed: 0, cmyk: false });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.files.length, 1);
  assert.match(body.files[0], /^exports\/keepsake-set-f4-\d{8}-\d{4}\.pdf$/);
  assert.ok(Array.isArray(body.warnings));
  const file = path.join(dataDir, "projects", id, body.files[0]);
  const pdf = await PDFDocument.load(await fs.readFile(file));
  assert.equal(pdf.getPageCount(), 9);
  for (const pg of pdf.getPages()) {
    const { width, height } = pg.getMediaBox();
    assert.ok(Math.abs(width - 609.45) <= 0.5, `width ${width}`);
    assert.ok(Math.abs(height - 935.43) <= 0.5, `height ${height}`);
  }
  // a second export in the same minute doesn't overwrite the first
  const r2 = await (await exportReq(real, id, { pieceId: "keepsake-set", paper: "f4", bleed: 0, cmyk: false })).json();
  assert.notEqual(r2.files[0], body.files[0]);
  assert.match(r2.files[0], /-\d{4}(-\d+)?\.pdf$/);
});

test("bleed on a piece without bleed is refused", { timeout: 120000 }, async () => {
  const id = await makeProject(real, "sunflower", false);
  const r = await exportReq(real, id, { pieceId: "keepsake-set", paper: "f4", bleed: 1, cmyk: false });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).error, "Keepsake set is printed several to a sheet and has no bleed option");
});

test("unknown piece and wrong paper are refused", { timeout: 120000 }, async () => {
  const id = await makeProject(real, "sunflower", false);
  assert.equal((await exportReq(real, id, { pieceId: "nope", paper: "f4", bleed: 0 })).status, 400);
  assert.equal((await exportReq(real, id, { pieceId: "keepsake-set", paper: "a9", bleed: 0 })).status, 400);
});

test("bleed piece on A5 exports (148+16) x (210+16) mm", { timeout: 120000 }, async () => {
  const id = await makeProject(mini, "mini", false);
  const r = await exportReq(mini, id, { pieceId: "card", paper: "a5", bleed: true, cmyk: false });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.match(body.files[0], /^exports\/card-a5-\d{8}-\d{4}-bleed\.pdf$/);
  const pdf = await PDFDocument.load(await fs.readFile(path.join(dataDir, "mini", "projects", id, body.files[0])));
  assert.equal(pdf.getPageCount(), 1);
  const { width, height } = pdf.getPage(0).getMediaBox();
  assert.ok(Math.abs(width - 164 * MM) <= 0.5, `width ${width}`);
  assert.ok(Math.abs(height - 226 * MM) <= 0.5, `height ${height}`);
});

const havePdfium = spawnSync("python3", ["-c", "import pypdfium2"]).status === 0;
test("parity: page 1 matches collection/keepsake-print.html", { timeout: 120000, skip: havePdfium ? false : "python3 with pypdfium2 not available" }, async () => {
  const id = await makeProject(real, "sunflower", true);
  const body = await (await exportReq(real, id, { pieceId: "keepsake-set", paper: "f4", bleed: 0, cmyk: false })).json();
  const studioPdf = path.join(dataDir, "projects", id, body.files[0]);
  const oldPdf = path.join(tmp, "old.pdf");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    // Hermetic: the reference page links Google Fonts. Serve its CSS and font files from the
    // theme's local copies (the same faces) and refuse every other network request.
    const fontsDir = path.join(realThemes, "sunflower");
    const localCss = (await fs.readFile(path.join(fontsDir, "fonts.css"), "utf8")).replace(/url\("fonts\//g, 'url("https://fonts.gstatic.com/local/');
    const offline = [];
    await page.route(/^https?:\/\//, async (route) => {
      const url = new URL(route.request().url());
      if (url.host === "fonts.googleapis.com") return route.fulfill({ contentType: "text/css", body: localCss });
      if (url.host === "fonts.gstatic.com" && url.pathname.startsWith("/local/")) {
        const body = await fs.readFile(path.join(fontsDir, "fonts", path.basename(url.pathname)));
        return route.fulfill({ contentType: "font/woff2", headers: { "Access-Control-Allow-Origin": "*" }, body });
      }
      offline.push(url.href);
      return route.abort();
    });
    await page.goto("file://" + path.join(repoRoot, "collection", "keepsake-print.html"));
    await page.evaluate(() => document.fonts.ready);
    // check() is also true when no face of that family exists, so require a loaded script face too
    await page.waitForFunction(() => document.fonts.check('40px "Pinyon Script"') && document.fonts.check('16px "Cormorant Garamond"')
      && [...document.fonts].some((f) => /Pinyon Script/.test(f.family) && f.status === "loaded"));
    // the page re-renders its sheets once fonts are ready; let that frame paint
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.deepEqual(offline, []);
    await page.emulateMedia({ media: "print" });
    await page.pdf({ path: oldPdf, preferCSSPageSize: true, printBackground: true });
  } finally {
    await browser.close();
  }
  const script = `
import sys, pypdfium2 as pdfium
for src, out in ((sys.argv[1], sys.argv[3]), (sys.argv[2], sys.argv[4])):
    pdf = pdfium.PdfDocument(src)
    pdf[0].render(scale=1).to_pil().convert("L").save(out)
    print(len(pdf))
`;
  const a = path.join(tmp, "studio.png");
  const b = path.join(tmp, "old.png");
  const run = spawnSync("python3", ["-I", "-c", script, studioPdf, oldPdf, a, b], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const cmp = spawnSync("python3", ["-I", "-c", `
import sys
from PIL import Image, ImageChops
x, y = Image.open(sys.argv[1]), Image.open(sys.argv[2])
assert x.size == y.size, (x.size, y.size)
d = ImageChops.difference(x, y).point(lambda v: 255 if v > 16 else 0)
print(sum(1 for v in d.getdata() if v) / (x.size[0] * x.size[1]))
`, a, b], { encoding: "utf8" });
  assert.equal(cmp.status, 0, cmp.stderr);
  const ink = spawnSync("python3", ["-I", "-c", "import sys;from PIL import Image;d=list(Image.open(sys.argv[1]).getdata());print(sum(1 for v in d if v<200)/len(d))", a], { encoding: "utf8" });
  assert.ok(Number(ink.stdout) > 0.02, `page 1 looks blank (ink ${ink.stdout})`);
  const frac = Number(cmp.stdout.trim());
  console.log(`parity: ${(frac * 100).toFixed(3)}% pixels differ by > 16 levels; page counts ${run.stdout.trim().split("\n").join(" vs ")}`);
  assert.ok(frac <= 0.01, `${(frac * 100).toFixed(2)}% of pixels differ`);
});

test("a photo that fails to load is reported in warnings", { timeout: 120000 }, async () => {
  const id = await makeProject(real, "sunflower", false);
  const base = baseOf(real);
  const p = await (await fetch(base + `/api/projects/${id}`)).json();
  p.photos = ["missing.jpg"];
  const counts = Object.fromEntries(["invitation", "polaroid"].map((k) => [k, k === "polaroid" ? 1 : 0]));
  p.pieces = { "keepsake-set": { inOrder: true, paper: "f4", options: { counts: Object.fromEntries(Object.keys(p.pieces["keepsake-set"]?.options?.counts || {}).map((k) => [k, 0])) } } };
  p.pieces["keepsake-set"].options.counts = { ...p.pieces["keepsake-set"].options.counts, ...counts };
  assert.equal((await fetch(base + `/api/projects/${id}`, { method: "PUT", headers: J, body: JSON.stringify(p) })).status, 200);
  const r = await exportReq(real, id, { pieceId: "keepsake-set", paper: "f4", bleed: 0, cmyk: false });
  assert.equal(r.status, 200);
  assert.ok((await r.json()).warnings.includes("A photo didn't load: missing.jpg"));
});
