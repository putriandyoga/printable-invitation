import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startServer } from "../server/http.js";

const themesDir = fileURLToPath(new URL("../themes", import.meta.url));
let srv, browser, page, dataDir, base;

before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-ui-"));
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {}, ghostscript: false });
  base = srv.url.replace(/\/$/, "");
  browser = await chromium.launch();
  page = await browser.newPage();
});
after(async () => {
  if (browser) await browser.close();
  if (srv) await new Promise((r) => srv.server.close(r));
  if (dataDir) await fs.rm(dataDir, { recursive: true, force: true });
});

test("create a couple from a theme, then duplicate it", { timeout: 120000 }, async () => {
  await page.goto(base + "/");
  await page.getByText("No couples yet").waitFor();
  await page.getByRole("button", { name: "New couple" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Choose a theme").waitFor();
  await page.waitForFunction(() => { const i = document.querySelector("#gallery img"); return i && i.complete && i.naturalWidth > 0; });
  await dialog.getByRole("button", { name: /Sunflower Romance/ }).click();
  await dialog.getByLabel("Bride's name").fill("Putri");
  await dialog.getByLabel("Groom's name").fill("Yoga");
  await dialog.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/project\.html\?id=putri-yoga$/);

  await page.goto(base + "/");
  await page.getByText("Putri & Yoga", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Duplicate" }).click();
  const dup = page.getByRole("dialog");
  await dup.getByLabel("Bride's name").fill("Ayu");
  await dup.getByLabel("Groom's name").fill("Bagus");
  await dup.getByRole("button", { name: "Duplicate" }).click();
  await page.getByText("Ayu & Bagus", { exact: true }).waitFor();
  assert.ok(await page.getByText("Putri & Yoga", { exact: true }).isVisible());
});
