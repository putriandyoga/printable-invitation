// Ported from studio/test/export.test.js, plus the new export route's own cases: the Export tab's
// "Export all ticked", the files list and download, a photo's EXIF rotation and low resolution.
// The old mini fixture's SVG card (A5, bleed) has no counterpart in the installed themes, so the
// bleed size case prints the Sunflower voting poster (HTML, A4, bleed) instead.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import sharp from "sharp";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import { MM, J, baseOf, exportReq, makeProject, openPrint, projectFolder, referenceRoot, startStudio, updateProject } from "./helpers.js";
import { referencePdf, studioPdf, comparePdfs, parityReady, putriYoga, createProject, pdfPixels } from "./parity.js";

let real, dataDir;

before(async () => {
  real = await startStudio({ ghostscript: false });
  dataDir = real.dataDir;
});
after(async () => {
  if (real) await real.close();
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

// The route applies the studio bleed only to pieces that take it (the old single-piece route
// refused it with 400; exportPiece still does, see src/server/export.test.ts).
test("bleed on a piece without bleed exports without it and says so", { timeout: 120000 }, async () => {
  const id = await makeProject(real, "sunflower", false);
  const r = await exportReq(real, id, { pieceId: "keepsake-set", paper: "f4", bleed: 1, cmyk: false });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.match(body.files[0], /^exports\/keepsake-set-f4-\d{8}-\d{4}\.pdf$/, "no -bleed suffix");
  assert.ok(body.warnings.includes("Keepsake set is printed several to a sheet, so it was exported without bleed."), JSON.stringify(body.warnings));
});

test("unknown piece and wrong paper are refused", { timeout: 120000 }, async () => {
  const id = await makeProject(real, "sunflower", false);
  assert.equal((await exportReq(real, id, { pieceId: "nope", paper: "f4", bleed: 0 })).status, 400);
  const wrong = await exportReq(real, id, { pieceId: "keepsake-set", paper: "a9", bleed: 0 });
  assert.equal(wrong.status, 400);
  assert.equal((await wrong.json()).error, "Keepsake set can't be printed on paper a9");
  assert.equal((await exportReq(real, "no-such-couple", { pieceId: "keepsake-set", bleed: 0 })).status, 404);
  assert.equal((await exportReq(real, id, { pieces: "keepsake-set" })).status, 400, "pieces is a list");
  assert.equal((await exportReq(real, id, { pieces: ["keepsake-set", "wish-cards"], paper: "a4" })).status, 400, "a paper only for one piece");
  assert.equal((await exportReq(real, id, { pieces: ["wish-cards", "nope"] })).status, 400, "one wrong id exports nothing");
  assert.deepEqual(await fs.readdir(path.join(dataDir, "projects", id, "exports")).catch(() => []), []);
});

test("bleed piece on A4 exports (210+16) x (297+16) mm", { timeout: 120000 }, async () => {
  const id = await makeProject(real, "sunflower", false);
  const r = await exportReq(real, id, { pieceId: "voting-poster", paper: "a4", bleed: true, cmyk: false });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.match(body.files[0], /^exports\/voting-poster-a4-\d{8}-\d{4}-bleed\.pdf$/);
  const pdf = await PDFDocument.load(await fs.readFile(path.join(dataDir, "projects", id, body.files[0])));
  assert.equal(pdf.getPageCount(), 1);
  const { width, height } = pdf.getPage(0).getMediaBox();
  assert.ok(Math.abs(width - 226 * MM) <= 0.5, `width ${width}`);
  assert.ok(Math.abs(height - 313 * MM) <= 0.5, `height ${height}`);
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
  const id = await createProject(real, fixture, { assets: [["location.png", path.join(referenceRoot, "img", "location.png")]] });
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
  assert.equal((await fetch(baseOf(real) + `/api/projects/${id}/photos/location.png`)).status, 200);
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

// ---- the new route ---------------------------------------------------------------------------

test("export all ticked: no pieces given exports every ticked piece, results per piece", { timeout: 180000 }, async () => {
  const id = await createProject(real, putriYoga());
  let r = await exportReq(real, id, { cmyk: false, bleed: false });
  assert.equal(r.status, 400, "nothing ticked yet");
  assert.match((await r.json()).error, /Tick pieces in the Pieces tab/);
  await updateProject(real, id, (p) => ({ ...p, pieces: { "voting-poster": { inOrder: true, options: {} }, "wish-cards": { inOrder: true, options: { sheets: 1, sign: false } }, "date-night": { inOrder: false, options: {} } } }));
  r = await exportReq(real, id, { cmyk: false, bleed: true });
  const body = await r.json();
  assert.equal(r.status, 200, body.error);
  assert.deepEqual(body.results.map((x) => x.pieceId), ["wish-cards", "voting-poster"], "in the theme's order");
  assert.match(body.results[1].files[0], /^exports\/voting-poster-a3-\d{8}-\d{4}-bleed\.pdf$/, "the poster's default paper, with bleed");
  assert.match(body.results[0].files[0], /^exports\/wish-cards-a4-landscape-\d{8}-\d{4}\.pdf$/, "the cards without bleed");
  assert.ok(body.results[0].warnings.includes("Wish cards is printed several to a sheet, so it was exported without bleed."));
  assert.deepEqual(body.files, [...body.results[0].files, ...body.results[1].files]);

  // the files list, newest first, and a download
  const list = await (await fetch(baseOf(real) + `/api/projects/${id}/files`)).json();
  assert.deepEqual(new Set(list.files.map((f) => `exports/${f.name}`)), new Set(body.files));
  const poster = list.files.find((f) => f.name.startsWith("voting-poster"));
  assert.equal(poster.bleed, true);
  assert.equal(poster.cmyk, false);
  assert.ok(poster.size > 1000);
  const dl = await fetch(baseOf(real) + `/api/projects/${id}/files/${poster.name}?download=1`);
  assert.equal(dl.status, 200);
  assert.equal(dl.headers.get("content-type"), "application/pdf");
  assert.equal(dl.headers.get("content-disposition"), `attachment; filename="${poster.name}"`);
  assert.equal((await dl.arrayBuffer()).byteLength, poster.size);
  assert.equal((await fetch(baseOf(real) + `/api/projects/${id}/files/project.json`)).status, 400);
  assert.equal((await fetch(baseOf(real) + `/api/projects/${id}/files/..%2Fproject.json`)).status, 400);
  assert.equal((await fetch(baseOf(real) + `/api/projects/${id}/files/gone.pdf`)).status, 404);
});

test("the print route refuses another host (the proxy guard covers it)", { timeout: 30000 }, async () => {
  const id = await createProject(real, putriYoga());
  const ok = await fetch(baseOf(real) + `/print/${id}/voting-poster?paper=a4`);
  assert.equal(ok.status, 200);
  // fetch won't send a foreign Host header, node:http will (a DNS-rebinding page would)
  const status = await new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port: real.port, path: `/print/${id}/voting-poster?paper=a4`, headers: { Host: "evil.example" } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on("error", reject);
  });
  assert.equal(status, 403);
});

test("the print route reports an unknown couple or piece in __printError", { timeout: 60000 }, async () => {
  const id = await createProject(real, putriYoga());
  const browser = await chromium.launch();
  try {
    for (const [couple, piece, wanted] of [["no-such-couple", "voting-poster", /Unknown project/], [id, "nope", /has no piece nope/]]) {
      const page = await openPrint(browser, real, couple, piece, { paper: "a4" });
      const err = await page.evaluate(() => window.__printError);
      assert.match(err, wanted);
      assert.equal(await page.evaluate(() => window.__printReady), undefined);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

// A JPEG stored as shot (EXIF orientation 6: turn 90 degrees clockwise to view): left half red,
// right half blue as stored, so upright the top is red and the bottom blue.
async function rotatedJpeg(size) {
  const raw = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) raw[(y * size + x) * 3 + (x < size / 2 ? 0 : 2)] = 255;
  return sharp(raw, { raw: { width: size, height: size, channels: 3 } }).jpeg({ quality: 95 }).withMetadata({ orientation: 6 }).toBuffer();
}

async function upload(srv, id, name, bytes) {
  const r = await fetch(baseOf(srv) + `/api/projects/${id}/photos?name=${encodeURIComponent(name)}`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: bytes });
  const body = await r.json();
  assert.equal(r.status, 201, body.error);
  return body.file;
}

// The photo frame ("photo1", on keepsake props sheet 5) in mm on its page; only that sheet prints.
async function frameOf(srv, id) {
  const browser = await chromium.launch();
  try {
    const page = await openPrint(browser, srv, id, "keepsake-props", { paper: "a4" });
    return await page.evaluate(() => {
      const img = document.querySelector("#out > .page image");
      return ["x", "y", "width", "height"].map((k) => Number(img.getAttribute(k)));
    });
  } finally {
    await browser.close();
  }
}

test("an EXIF-rotated photo prints upright in the exported PDF", { timeout: 180000 }, async () => {
  const id = await createProject(real, putriYoga());
  const stored = await rotatedJpeg(1600);
  const file = await upload(real, id, "rotated.jpg", stored);
  // the original is kept as uploaded, rotation flag and all
  assert.equal((await sharp(await fs.readFile(path.join(projectFolder(real, id), "photos", file))).metadata()).orientation, 6);
  await updateProject(real, id, (p) => ({ ...p, pieces: { "keepsake-props": { inOrder: true, options: { photo1: file, photo2: "none", sheets: { sheet1: 0, sheet2: 0, sheet3: 0, sheet4: 0, sheet5: 1, sheet6: 0 } } } } }));
  const [x, y, w, h] = await frameOf(real, id);
  const pdf = await studioPdf(real, id, { pieceId: "keepsake-props", paper: "a4" });
  const quarter = (fx, fy) => [x + w * fx, y + h * fy];
  const [tl, tr, bl, br] = await pdfPixels(pdf, 0, [quarter(0.25, 0.25), quarter(0.75, 0.25), quarter(0.25, 0.75), quarter(0.75, 0.75)]);
  const red = ([r, g, b]) => r > 200 && g < 60 && b < 60;
  const blue = ([r, g, b]) => b > 200 && r < 60 && g < 60;
  assert.ok(red(tl) && red(tr), `top half is red: ${tl} ${tr}`);
  assert.ok(blue(bl) && blue(br), `bottom half is blue: ${bl} ${br}`);
});

test("a photo under 200 dpi in its slot is a warning; a large one is not", { timeout: 180000 }, async () => {
  const id = await createProject(real, putriYoga());
  const small = await upload(real, id, "small.jpg", await sharp({ create: { width: 300, height: 300, channels: 3, background: "#c08040" } }).jpeg().toBuffer());
  const large = await upload(real, id, "large.jpg", await sharp({ create: { width: 2400, height: 2400, channels: 3, background: "#4080c0" } }).jpeg().toBuffer());
  await updateProject(real, id, (p) => ({ ...p, pieces: { "keepsake-props": { inOrder: true, options: { photo1: small, photo2: large } } } }));
  const r = await exportReq(real, id, { pieceId: "keepsake-props", paper: "a4", cmyk: false, bleed: false });
  const body = await r.json();
  assert.equal(r.status, 200, body.error);
  const low = body.warnings.filter((w) => w.includes("dpi"));
  assert.equal(low.length, 1, JSON.stringify(body.warnings));
  assert.match(low[0], /^The photo small\.jpg prints at about \d+ dpi in its slot, under 200 dpi/);
});
