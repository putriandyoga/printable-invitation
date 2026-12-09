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

test("an unreadable couple is shown greyed with its reason and no actions", { timeout: 60000 }, async () => {
  await fs.mkdir(path.join(dataDir, "projects", "broken-couple"), { recursive: true });
  await fs.writeFile(path.join(dataDir, "projects", "broken-couple", "project.json"), "{ nope");
  await page.goto(base + "/");
  const row = page.locator("#list li", { hasText: "broken-couple can't be opened: project.json is damaged" });
  await row.waitFor();
  assert.match(await row.getAttribute("class"), /\bbroken\b/);
  assert.equal(await row.locator("a, button").count(), 0);
  await fs.rm(path.join(dataDir, "projects", "broken-couple"), { recursive: true });
});

test("the Duplicate button is off while its request runs", { timeout: 60000 }, async () => {
  await page.goto(base + "/");
  await page.getByText("Putri & Yoga", { exact: true }).waitFor();
  let release;
  const held = new Promise((r) => (release = r));
  const hold = async (route) => {
    await held;
    await route.continue();
  };
  await page.route("**/api/projects/putri-yoga/duplicate", hold);
  await page.getByRole("button", { name: "Duplicate Putri & Yoga" }).click();
  const dup = page.getByRole("dialog");
  await dup.getByLabel("Bride's name").fill("Sekar");
  await dup.getByLabel("Groom's name").fill("Adi");
  const submit = dup.getByRole("button", { name: "Duplicate" });
  await submit.click();
  await page.waitForFunction(() => document.querySelector("#dup-form [type=submit]").disabled);
  release();
  await page.getByText("Sekar & Adi", { exact: true }).waitFor();
  await page.unroute("**/api/projects/putri-yoga/duplicate", hold);
  // opening the dialog again gives a working button
  await page.getByRole("button", { name: "Duplicate Sekar & Adi" }).click();
  assert.equal(await page.getByRole("dialog").getByRole("button", { name: "Duplicate" }).isDisabled(), false);
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
});

test("when every couple is archived the list says how to see them", { timeout: 60000 }, async () => {
  const list = await (await fetch(base + "/api/projects")).json();
  for (const p of list.filter((x) => !x.error && !x.archived)) {
    await fetch(base + `/api/projects/${p.id}/archive`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived: true }) });
  }
  await page.goto(base + "/");
  const msg = page.getByText("All couples are archived. Tick Show archived to see them.");
  await msg.waitFor();
  assert.ok(await page.getByLabel("Show archived").isVisible());
  await page.getByLabel("Show archived").check();
  await page.getByText("Putri & Yoga", { exact: true }).waitFor();
  assert.equal(await msg.isVisible(), false);
});
