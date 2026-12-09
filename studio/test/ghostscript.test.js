import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { startServer } from "../server/http.js";
import { findGhostscript } from "../server/ghostscript.js";
import { makeProject, exportReq } from "./helpers.js";

const realThemes = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "themes");
const WIN = { platform: "win32", env: {} };
const gsPath = (v) => `C:\\Program Files\\gs\\gs${v}\\bin\\gswin64c.exe`;

test("windows: newest installed gs wins, compared numerically", () => {
  const have = [gsPath("10.04.0"), gsPath("9.56.1"), gsPath("9.9")];
  const found = findGhostscript({ ...WIN, exists: (p) => have.includes(p), listDir: () => ["gs9.56.1", "gs10.04.0", "gs9.9", "other"] });
  assert.equal(found, gsPath("10.04.0"));
});

test("windows: PATH entry wins over Program Files; missing gives null", () => {
  const onPath = "D:\\tools\\gswin64c.exe";
  assert.equal(findGhostscript({ platform: "win32", env: { PATH: "C:\\x;D:\\tools" }, exists: (p) => p === onPath, listDir: () => [] }), onPath);
  assert.equal(findGhostscript({ ...WIN, exists: () => false, listDir: () => { throw new Error("no dir"); } }), null);
});

test("other platforms: gs on PATH", () => {
  const exists = (p) => p === "/opt/bin/gs";
  assert.equal(findGhostscript({ platform: "linux", env: { PATH: "/usr/bin:/opt/bin" }, exists }), "/opt/bin/gs");
  assert.equal(findGhostscript({ platform: "linux", env: { PATH: "/usr/bin" }, exists }), null);
});

let dataDir, missing, real;
const realGs = findGhostscript();
before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-gs-"));
  missing = await startServer({ port: 0, dataDir: path.join(dataDir, "a"), themesDir: realThemes, onThemeErrors: () => {}, ghostscript: false });
  real = await startServer({ port: 0, dataDir: path.join(dataDir, "b"), themesDir: realThemes, onThemeErrors: () => {} });
});
after(async () => {
  await missing.close();
  await real.close();
  await fs.rm(dataDir, { recursive: true, force: true });
});

// Every stream in the file, inflated when FlateDecode, as latin1 text.
function streamsText(buf) {
  const raw = buf.toString("latin1");
  let out = raw;
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(raw))) {
    const start = m.index + m[0].length;
    const end = raw.indexOf("endstream", start);
    if (end < 0) break;
    try { out += "\n" + zlib.inflateSync(buf.subarray(start, end)).toString("latin1"); } catch { /* not flate */ }
  }
  return out;
}

test("system reports the forced-missing and detected ghostscript", async () => {
  assert.equal((await (await fetch(missing.url + "api/system")).json()).ghostscript, null);
  assert.equal((await (await fetch(real.url + "api/system")).json()).ghostscript, realGs);
});

test("cmyk without ghostscript keeps the RGB file and warns", { timeout: 120000 }, async () => {
  const id = await makeProject(missing, "sunflower", true);
  const r = await exportReq(missing, id, { pieceId: "keepsake-set", paper: "f4", bleed: 0, cmyk: true });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.files.length, 1);
  assert.ok(body.warnings.includes("CMYK needs Ghostscript, which isn't installed. The RGB PDF was saved."));
});

test("cmyk with ghostscript writes a DeviceCMYK copy", { timeout: 120000, skip: realGs ? false : "Ghostscript is not installed" }, async () => {
  const id = await makeProject(real, "sunflower", true);
  const r = await exportReq(real, id, { pieceId: "keepsake-set", paper: "f4", bleed: 0, cmyk: true });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.files.length, 2);
  assert.match(body.files[0], /^exports\/keepsake-set-f4-\d{8}-\d{4}\.pdf$/);
  assert.match(body.files[1], /^exports\/keepsake-set-f4-\d{8}-\d{4}-cmyk\.pdf$/);
  const dir = path.join(dataDir, "b", "projects", id);
  const rgb = await fs.readFile(path.join(dir, body.files[0]));
  const cmyk = await fs.readFile(path.join(dir, body.files[1]));
  assert.ok(!streamsText(rgb).includes("/DeviceCMYK"), "RGB file must not use DeviceCMYK");
  assert.ok(streamsText(cmyk).includes("/DeviceCMYK"), "CMYK file must use DeviceCMYK");
  assert.equal((await PDFDocument.load(cmyk)).getPageCount(), (await PDFDocument.load(rgb)).getPageCount());
});

test("cmyk export without the flag writes only the RGB file", { timeout: 120000 }, async () => {
  const id = await makeProject(real, "sunflower", true);
  const body = await (await exportReq(real, id, { pieceId: "keepsake-set", paper: "f4", bleed: 0 })).json();
  assert.equal(body.files.length, 1);
});

test("a failing ghostscript leaves no partial CMYK file", { timeout: 120000, skip: process.platform === "win32" }, async () => {
  const stub = path.join(dataDir, "fake-gs.sh");
  await fs.writeFile(stub, '#!/bin/sh\nwhile [ "$1" != "-o" ]; do shift; done\nprintf partial > "$2"\necho "Error: boom" >&2\nexit 1\n');
  await fs.chmod(stub, 0o755);
  const srv = await startServer({ port: 0, dataDir: path.join(dataDir, "c"), themesDir: realThemes, onThemeErrors: () => {}, ghostscript: stub });
  try {
    const id = await makeProject(srv, "sunflower", true);
    const r = await exportReq(srv, id, { pieceId: "keepsake-set", paper: "f4", bleed: 0, cmyk: true });
    assert.equal(r.status, 200);
    const body = await r.json();
    assert.equal(body.files.length, 1);
    assert.ok(body.warnings.includes("CMYK conversion failed: Error: boom"), JSON.stringify(body.warnings));
    const left = await fs.readdir(path.join(dataDir, "c", "projects", id, "exports"));
    assert.ok(!left.some((f) => f.endsWith("-cmyk.pdf")), left.join());
  } finally {
    await srv.close();
  }
});
