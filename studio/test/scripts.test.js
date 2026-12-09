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
  assert.ok(s.includes("title Print studio — keep this open"));
  assert.ok(s.includes("Run setup.bat first."));
});

test("setup.bat installs, checks node and ghostscript", async () => {
  const s = await read("setup.bat");
  for (const part of ["where node", "npm install", "npx playwright install chromium", "gswin64c",
    "Optional: install Ghostscript for CMYK", "winget install ArtifexSoftware.GhostScript",
    "Setup finished. Double-click start.bat to open the studio."]) {
    assert.ok(s.includes(part), part);
  }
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
