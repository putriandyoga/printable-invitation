import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { startServer } from "../server/http.js";
import { makeProject, exportReq, baseOf, J, repoRoot } from "./helpers.js";
import { referencePdf, studioPdf, comparePdfs, parityReady, putriYoga, createProject } from "./parity.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const realThemes = path.join(here, "..", "themes");
const miniThemes = path.join(here, "fixtures", "themes");
const MM = 72 / 25.4;

let dataDir, real, mini;

before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-export-"));
  real = await startServer({ port: 0, dataDir, themesDir: realThemes, onThemeErrors: () => {} });
  mini = await startServer({ port: 0, dataDir: path.join(dataDir, "mini"), themesDir: miniThemes, onThemeErrors: () => {} });
});
after(async () => {
  await real.close();
  await mini.close();
  await fs.rm(dataDir, { recursive: true, force: true });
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

test("parity: page 1 matches collection/keepsake-print.html", { timeout: 120000, skip: parityReady }, async () => {
  const id = await makeProject(real, "sunflower", true);
  const studio = await studioPdf(real, id, { pieceId: "keepsake-set", paper: "f4" });
  const reference = await referencePdf("collection/keepsake-print.html");
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference, { pages: [0] });
  console.log(`parity: ${(cmp.worst * 100).toFixed(3)}% pixels differ by > 16 levels; page counts ${cmp.pages.join(" vs ")}`);
  assert.ok(cmp.ink[0] > 0.02, `page 1 looks blank (ink ${cmp.ink[0]})`);
  assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});

test("putriYoga and createProject give the inventory couple on the server", { timeout: 60000 }, async () => {
  const fixture = putriYoga({ nickname: "Kano-kano", islamic: true, qr: "location.png", resepsiOnly: true, longNames: true, project: { couple: { bride: { instagram: "@putri" } } } });
  const id = await createProject(real, fixture, { assets: [["location.png", path.join(repoRoot, "img", "location.png")]] });
  const p = await (await fetch(baseOf(real) + `/api/projects/${id}`)).json();
  assert.equal(p.lang, "id");
  assert.deepEqual(p.events.map((e) => [e.type, e.date, e.start, e.qr]), [["resepsi", "2027-01-17", "08.00", "location.png"]]);
  assert.equal(p.couple.bride.full, "Putri Nabella");
  assert.equal(p.couple.bride.nickname, "Kano-kano");
  assert.equal(p.couple.bride.instagram, "@putri");
  assert.equal(p.couple.bride.father, "Samsi (Anci Bengkel)");
  assert.equal(p.couple.groom.father, "Priyo Gunawan Sasmita Wijaya");
  assert.equal(p.families.length, 4);
  assert.deepEqual(p.religious, { bismillah: false, islamic: true });
  assert.deepEqual(p.photos, []);
  assert.equal((await fetch(baseOf(real) + `/files/${id}/photos/location.png`)).status, 200);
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
