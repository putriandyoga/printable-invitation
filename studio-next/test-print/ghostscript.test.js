// Ported from studio/test/ghostscript.test.js: the export cases with Ghostscript missing, real and
// failing. The lookup cases are in src/server/ghostscript.test.ts. The old studio passed
// `ghostscript` to its server; the new one reads GHOSTSCRIPT (none, or a path) from the env.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { makeProject, exportReq, startStudio } from "./helpers.js";

// gs on PATH, as the studio looks it up (src/server/ghostscript.ts findGhostscript).
function findGhostscript() {
  const win = process.platform === "win32";
  const dirs = (process.env.PATH ?? process.env.Path ?? "").split(win ? ";" : ":").filter(Boolean);
  for (const exe of win ? ["gswin64c.exe", "gswin32c.exe"] : ["gs"]) {
    for (const dir of dirs) if (existsSync(path.join(dir, exe))) return path.join(dir, exe);
  }
  return null;
}

let dataDir, missing, real;
const realGs = findGhostscript();
before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-gs-"));
  missing = await startStudio({ ghostscript: false });
  real = await startStudio();
});
after(async () => {
  if (missing) await missing.close();
  if (real) await real.close();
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

test("settings report the forced-missing and detected ghostscript", async () => {
  assert.deepEqual((await (await fetch(missing.url + "api/settings")).json()).ghostscript, { found: false, path: null });
  const found = (await (await fetch(real.url + "api/settings")).json()).ghostscript;
  if (realGs) assert.deepEqual(found, { found: true, path: realGs });
  else assert.equal(found.found, false);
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
  const dir = path.join(real.dataDir, "projects", id);
  const rgb = await fs.readFile(path.join(dir, body.files[0]));
  const cmyk = await fs.readFile(path.join(dir, body.files[1]));
  assert.ok(!streamsText(rgb).includes("/DeviceCMYK"), "RGB file must not use DeviceCMYK");
  assert.ok(streamsText(cmyk).includes("/DeviceCMYK"), "CMYK file must use DeviceCMYK");
  assert.equal((await PDFDocument.load(cmyk)).getPageCount(), (await PDFDocument.load(rgb)).getPageCount());
  const list = await (await fetch(real.url + `api/projects/${id}/files`)).json();
  assert.equal(list.files.find((f) => `exports/${f.name}` === body.files[1]).cmyk, true);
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
  const srv = await startStudio({ ghostscript: stub });
  try {
    const id = await makeProject(srv, "sunflower", true);
    const r = await exportReq(srv, id, { pieceId: "keepsake-set", paper: "f4", bleed: 0, cmyk: true });
    assert.equal(r.status, 200);
    const body = await r.json();
    assert.equal(body.files.length, 1);
    assert.ok(body.warnings.includes("CMYK conversion failed: Error: boom"), JSON.stringify(body.warnings));
    const left = await fs.readdir(path.join(srv.dataDir, "projects", id, "exports"));
    assert.ok(!left.some((f) => f.endsWith("-cmyk.pdf")), left.join());
  } finally {
    await srv.close();
  }
});
