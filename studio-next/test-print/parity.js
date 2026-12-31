// Test helper, ported from studio/test/parity.js: compare a studio PDF with the PDF of the source
// page it reproduces (a copy of the *.html at the repo root, in fixtures/reference).
//   const ref = await referencePdf("aa-undangan-bigger.html", { setup: async (page) => ... });
//   const mine = await studioPdf(srv, id, { pieceId, paper, options });
//   const { pages, worst } = await comparePdfs(mine, ref);
// Parity tests use { skip: parityReady }: comparing needs python3 with pypdfium2 and Pillow.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { sampleProject } from "../src/engine/fixtures.js";
import { J, appRoot, baseOf, exportReq, projectFolder, referenceRoot } from "./helpers.js";

const themesDir = path.join(appRoot, "public", "themes");

export const parityReady = spawnSync("python3", ["-c", "import pypdfium2, PIL"]).status === 0
  ? false
  : "python3 with pypdfium2 and Pillow not available";

// Renders a source page (relative to fixtures/reference) to PDF the way the owner prints it: print media,
// preferCSSPageSize, backgrounds on. Google Fonts requests are served from the theme's local
// fonts; every other external request is aborted and listed in the result's `blocked`.
// setup(page) runs before printing and sets the page's own inputs (paper tabs, counts, ...).
export async function referencePdf(file, { setup, theme = "sunflower" } = {}) {
  const fontsDir = path.join(themesDir, theme);
  const localCss = (await fs.readFile(path.join(fontsDir, "fonts.css"), "utf8")).replace(/url\("fonts\//g, 'url("https://fonts.gstatic.com/local/');
  const blocked = [];
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route(/^https?:\/\//, async (route) => {
      const url = new URL(route.request().url());
      if (url.host === "fonts.googleapis.com") return route.fulfill({ contentType: "text/css", body: localCss });
      if (url.host === "fonts.gstatic.com" && url.pathname.startsWith("/local/")) {
        const body = await fs.readFile(path.join(fontsDir, "fonts", path.basename(url.pathname)));
        return route.fulfill({ contentType: "font/woff2", headers: { "Access-Control-Allow-Origin": "*" }, body });
      }
      blocked.push(url.href);
      return route.abort();
    });
    await page.goto("file://" + path.join(referenceRoot, file));
    // load every face the local css declares (as the print view does), then let the page re-render
    await page.evaluate(async () => {
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
      await document.fonts.ready;
    });
    if (setup) await setup(page);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    await page.emulateMedia({ media: "print" });
    const buf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    buf.blocked = blocked;
    return buf;
  } finally {
    await browser.close();
  }
}

// Saves the piece options (when given), exports with no bleed and no CMYK, returns the PDF.
export async function studioPdf(srv, projectId, { pieceId, paper, options } = {}) {
  const base = baseOf(srv);
  if (options) {
    const p = await (await fetch(base + `/api/projects/${projectId}`)).json();
    const own = (p.pieces && p.pieces[pieceId]) || {};
    p.pieces = { ...p.pieces, [pieceId]: { ...own, options: { ...own.options, ...options } } };
    const r = await fetch(base + `/api/projects/${projectId}`, { method: "PUT", headers: J, body: JSON.stringify(p) });
    assert.equal(r.status, 200, "saving the piece options");
  }
  const r = await exportReq(srv, projectId, { pieceId, paper, bleed: false, cmyk: false });
  const body = await r.json();
  assert.equal(r.status, 200, `export failed: ${body.error}`);
  return fs.readFile(path.join(projectFolder(srv, projectId), body.files[0]));
}

const COMPARE = `
import sys, json, pypdfium2 as pdfium
from PIL import ImageChops
a, b, scale, which = pdfium.PdfDocument(sys.argv[1]), pdfium.PdfDocument(sys.argv[2]), float(sys.argv[3]), json.loads(sys.argv[4])
n = min(len(a), len(b))
idx = [i for i in (which if which is not None else range(n)) if i < n]
diffs, ink = [], []
for i in idx:
    x = a[i].render(scale=scale).to_pil().convert("L")
    y = b[i].render(scale=scale).to_pil().convert("L")
    if x.size != y.size:
        sys.exit("page %d sizes differ: %s vs %s" % (i + 1, x.size, y.size))
    total = x.size[0] * x.size[1]
    diffs.append(sum(ImageChops.difference(x, y).histogram()[17:]) / total)
    ink.append(sum(x.histogram()[:200]) / total)
print(json.dumps({"pages": [len(a), len(b)], "diffs": diffs, "ink": ink}))
`;

// Renders both PDFs in grayscale at dpi and returns, per compared page, the share of pixels that
// differ by more than 16 levels; worst is the largest. ink is the share of dark pixels in a.
// pages limits the comparison to those 0-based page numbers (default: every page both have).
export async function comparePdfs(a, b, { dpi = 100, maxDiff = 0.01, pages } = {}) {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "studio-parity-"));
  try {
    const fa = path.join(tmp, "a.pdf");
    const fb = path.join(tmp, "b.pdf");
    await fs.writeFile(fa, a);
    await fs.writeFile(fb, b);
    const run = spawnSync("python3", ["-I", "-c", COMPARE, fa, fb, String(dpi / 72), JSON.stringify(pages ?? null)], { encoding: "utf8", maxBuffer: 1 << 24 });
    if (run.status !== 0) throw new Error(`comparing PDFs failed: ${run.stderr || run.stdout}`);
    const out = JSON.parse(run.stdout);
    const worst = out.diffs.length ? Math.max(...out.diffs) : 1;
    return { pages: out.pages, worst, diffs: out.diffs, ink: out.ink, ok: out.pages[0] === out.pages[1] && worst <= maxDiff };
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}

const RENDER_PAGE = `
import sys, json, pypdfium2 as pdfium
doc = pdfium.PdfDocument(sys.argv[1])
img = doc[int(sys.argv[2])].render(scale=float(sys.argv[3])).to_pil().convert("RGB")
pts = json.loads(sys.argv[4])
print(json.dumps([list(img.getpixel((int(x), int(y)))) for x, y in pts]))
`;

// RGB colours of a PDF page, rendered at dpi, at the given points (in mm from the top left).
export function pdfPixels(pdf, pageIndex, pointsMm, { dpi = 96 } = {}) {
  return (async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "studio-pixels-"));
    try {
      const f = path.join(tmp, "a.pdf");
      await fs.writeFile(f, pdf);
      const px = pointsMm.map(([x, y]) => [(x / 25.4) * dpi, (y / 25.4) * dpi]);
      const run = spawnSync("python3", ["-I", "-c", RENDER_PAGE, f, String(pageIndex), String(dpi / 72), JSON.stringify(px)], { encoding: "utf8" });
      if (run.status !== 0) throw new Error(`reading the PDF failed: ${run.stderr || run.stdout}`);
      return JSON.parse(run.stdout);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  })();
}

// The Putri & Yoga couple as aa-undangan-bigger.html has them (inventory 1.3): the engine's
// sampleProject, which is the old parity.js putriYoga.
export const putriYoga = sampleProject;

// Creates the project on the server and returns its id. assets ([fileName, absPath]) are copied
// straight into the project's photos folder, so they are files to point at, not listed photos.
export async function createProject(srv, project, { assets = [] } = {}) {
  const base = baseOf(srv);
  const { bride, groom } = project.couple;
  let r = await fetch(base + "/api/projects", { method: "POST", headers: J, body: JSON.stringify({ themeId: project.themeId, lang: project.lang, bride: bride.short, groom: groom.short }) });
  const created = await r.json();
  assert.equal(r.status, 201, `creating the project failed: ${created.error}`);
  if (assets.length) {
    const photos = path.join(projectFolder(srv, created.id), "photos");
    await fs.mkdir(photos, { recursive: true });
    for (const [name, file] of assets) await fs.copyFile(file, path.join(photos, name));
  }
  r = await fetch(base + `/api/projects/${created.id}`, { method: "PUT", headers: J, body: JSON.stringify({ ...project, id: created.id, updatedAt: created.updatedAt }) });
  assert.equal(r.status, 200, `saving the project failed: ${(await r.json()).error}`);
  return created.id;
}
