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
import { defaultProject } from "../shared/project.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const realThemes = path.join(here, "..", "themes");
const miniThemes = path.join(here, "fixtures", "themes");
const repoRoot = path.join(here, "..", "..");
const J = { "Content-Type": "application/json" };
const MM = 72 / 25.4;
const VENUE = "Kediaman Keluarga Mempelai Wanita";
const ADDRESS = "Jl. A. Yani KM 14.400, Gang 99, samping DHL Express";

let dataDir, real, mini, tmp;
const baseOf = (s) => s.url.replace(/\/$/, "");

async function makeProject(srv, themeId, withQr) {
  const base = baseOf(srv);
  const p = defaultProject({ themeId, lang: "en", bride: "Putri", groom: "Yoga" });
  p.events[0] = { ...p.events[0], date: "2027-01-17", start: "07.00", venue: VENUE, address: ADDRESS };
  p.events[1] = { ...p.events[1], date: "2027-01-17", start: "08.00", venue: VENUE, address: ADDRESS };
  p.rsvpBy = "2027-01-03";
  p.texts = { venueMap: ["Jl. A. Yani", "KM 14.400", "Gang 99", "DHL Express"] };
  let r = await fetch(base + "/api/projects", { method: "POST", headers: J, body: JSON.stringify({ themeId, lang: "en", bride: "Putri", groom: "Yoga" }) });
  const created = await r.json();
  if (withQr) {
    const bytes = await fs.readFile(path.join(repoRoot, "img", "location.png"));
    r = await fetch(base + `/api/projects/${created.id}/photos?name=location.png`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: bytes });
    p.events[1].qr = (await r.json()).file;
  }
  r = await fetch(base + `/api/projects/${created.id}`, { method: "PUT", headers: J, body: JSON.stringify({ ...p, id: created.id }) });
  assert.equal(r.status, 200);
  return created.id;
}
const exportReq = (srv, id, body) => fetch(baseOf(srv) + `/api/projects/${id}/export`, { method: "POST", headers: J, body: JSON.stringify(body) });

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
    await page.goto("file://" + path.join(repoRoot, "collection", "keepsake-print.html"));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500);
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
