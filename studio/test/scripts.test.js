import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFile(path.join(root, f), "utf8");

for (const f of ["setup.bat", "start.bat"]) {
  test(`${f} exists and uses CRLF line endings`, async () => {
    const s = await read(f);
    assert.ok(s.includes("\r\n"));
    assert.equal(s.replace(/\r\n/g, "").includes("\n"), false, "bare LF found");
    assert.match(s, /^@echo off/);
    assert.match(s, /cd \/d "%~dp0"/);
  });
}

test("start.bat runs the server with a title", async () => {
  const s = await read("start.bat");
  assert.ok(s.includes("node server\\main.js"));
  assert.ok(s.includes("title Print studio - keep this open"));
  assert.ok(s.includes("Run setup.bat first."));
});

test("setup.bat installs, checks node and ghostscript", async () => {
  const s = await read("setup.bat");
  for (const part of ["where node", "npm install", "npx playwright install chromium",
    "Optional: install Ghostscript for CMYK", "winget install ArtifexSoftware.GhostScript",
    "Setup finished. Double-click start.bat to open the studio."]) {
    assert.ok(s.includes(part), part);
  }
});

test("setup.bat needs Node 22 or newer", async () => {
  const s = await read("setup.bat");
  assert.ok(s.includes(">= 22 ? 0 : 1"));
  assert.ok(s.includes("Node.js 22 or newer is needed"));
  assert.ok(!/>= 20\b|Node\.js 20\b/.test(s));
});

test("setup.bat asks the studio's own findGhostscript, not a folder check", async () => {
  const s = await read("setup.bat");
  assert.ok(s.includes(`node -e "import('./server/ghostscript.js').then((m) => process.exit(m.findGhostscript() ? 0 : 1))"`));
  assert.ok(!s.includes("where gswin64c"));
  assert.ok(!s.includes("Program Files\\gs"));
});

test("the Ghostscript check line in setup.bat runs and answers with an exit code", async () => {
  const s = await read("setup.bat");
  const line = s.split("\r\n").find((l) => l.startsWith("node -e \"import('./server/ghostscript.js')"));
  const code = /^node -e "(.*)"$/.exec(line)[1];
  const { spawnSync } = await import("node:child_process");
  const run = spawnSync(process.execPath, ["-e", code], { cwd: root, encoding: "utf8" });
  const { findGhostscript } = await import("../server/ghostscript.js");
  assert.equal(run.status, findGhostscript() ? 0 : 1, run.stderr);
});

test("README doesn't promise pieces v1 doesn't have", async () => {
  const s = await read("README.md");
  assert.ok(s.includes("Choose the pieces you want. For now the Sunflower keepsake set is ready; more pieces come later."));
  assert.ok(!s.includes("such as the invitation, venue card and thank-you card"));
});

test(".gitattributes keeps bat files CRLF", async () => {
  assert.match(await read(".gitattributes"), /\*\.bat text eol=crlf/);
});

test("npm test runs node --test", async () => {
  assert.equal(JSON.parse(await read("package.json")).scripts.test, "node --test");
});

test("README has the sections and privacy instruction", async () => {
  const s = await read("README.md");
  const heads = ["What this is", "One-time setup", "Starting the studio each day", "Making an order",
    "Printing", "Where your projects live and how to back them up", "If something goes wrong",
    "Keep your designs private"];
  for (const h of heads) assert.match(s, new RegExp(`^#+ ${h}`, "m"), h);
  assert.ok(s.includes("putriandyoga/printable-invitation"));
  assert.ok(s.includes("Make private"));
  assert.ok(s.includes("studio-data"));
  assert.ok(s.includes("mahogany") && s.includes("sunflower gold"));
});

test("README has no all-caps lines", async () => {
  for (const line of (await read("README.md")).split(/\r?\n/)) {
    const letters = line.replace(/[^A-Za-z]/g, "");
    if (letters.length > 3) assert.notEqual(line, line.toUpperCase(), line);
  }
});

import { spawnSync } from "node:child_process";
import os from "node:os";

const SYNC = path.join(root, "scripts", "sync-collection.mjs");
const COLLECTION = path.join(root, "..", "collection");
const PAGES = ["keepsake-print.html", "keepsake-collection.html"];
const runSync = (...args) => spawnSync(process.execPath, [SYNC, ...args], { encoding: "utf8" });

test("sync-collection --check passes on the committed collection pages", () => {
  const r = runSync("--check");
  assert.equal(r.status, 0, r.stderr);
});

test("sync-collection --check exits 1 with a clear message when a page drifts, and a run repairs it", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "sync-"));
  try {
    for (const f of PAGES) await fs.copyFile(path.join(COLLECTION, f), path.join(dir, f));
    const f = path.join(dir, PAGES[0]);
    const html = await fs.readFile(f, "utf8");
    await fs.writeFile(f, html.replace("const K = {", "const K = { /* edited by hand */"));
    const bad = runSync("--check", "--dir", dir);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /keepsake-print\.html/);
    assert.match(bad.stderr, /Out of sync/);
    assert.equal(await fs.readFile(f, "utf8"), html.replace("const K = {", "const K = { /* edited by hand */"), "--check changes nothing");
    assert.equal(runSync("--dir", dir).status, 0);
    assert.equal(await fs.readFile(f, "utf8"), html, "a run restores the page");
    assert.equal(runSync("--check", "--dir", dir).status, 0);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("both collection pages keep their English labels equal to the theme's", async () => {
  const { default: TEXTS } = await import("../themes/sunflower/texts.js");
  const en = Object.fromEntries(Object.entries(TEXTS.en).filter(([k]) => k.startsWith("keepsake.")).map(([k, v]) => [k.slice(9), v]));
  assert.ok(Object.keys(en).length > 20);
  for (const f of PAGES) {
    const html = await fs.readFile(path.join(COLLECTION, f), "utf8");
    const m = /var KEEPSAKE_T = (\{[\s\S]*?\n {8}\});/.exec(html);
    assert.ok(m, `${f} has KEEPSAKE_T`);
    assert.deepEqual(JSON.parse(m[1]), en, f);
  }
});
