import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startServer } from "../server/http.js";
import { J, repoRoot } from "./helpers.js";

const themesDir = fileURLToPath(new URL("../themes", import.meta.url));
let srv, browser, page, dataDir, base;
const revealed = [];

before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-ui-project-"));
  srv = await startServer({
    port: 0, dataDir, themesDir, onThemeErrors: () => {}, ghostscript: false,
    reveal: async (file) => { revealed.push(file); },
  });
  base = srv.url.replace(/\/$/, "");
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
});
after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (dataDir) await fs.rm(dataDir, { recursive: true, force: true });
});

async function createCouple(bride, groom) {
  const r = await fetch(base + "/api/projects", { method: "POST", headers: J, body: JSON.stringify({ themeId: "sunflower", lang: "en", bride, groom }) });
  assert.equal(r.status, 201);
  return (await r.json()).id;
}
const readDisk = async (id) => JSON.parse(await fs.readFile(path.join(dataDir, "projects", id, "project.json"), "utf8"));
const saved = () => page.locator("#save-status", { hasText: /^Saved$/ }).waitFor();

test("edit Putri & Yoga, preview the keepsake set, export a PDF", { timeout: 240000 }, async () => {
  const id = await createCouple("Putri", "Yoga");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Putri & Yoga" }).waitFor();

  await page.getByRole("group", { name: /Akad nikah/ }).getByLabel("Date").fill("2027-01-17");
  await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Date").fill("2027-01-17");
  await saved();
  await page.reload();
  await page.getByRole("heading", { name: "Putri & Yoga" }).waitFor();
  assert.equal(await page.getByRole("group", { name: /Akad nikah/ }).getByLabel("Date").inputValue(), "2027-01-17");
  assert.equal(await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Date").inputValue(), "2027-01-17");
  assert.equal((await readDisk(id)).events[1].date, "2027-01-17");

  await page.waitForFunction(() => document.querySelectorAll("#preview .page").length === 9, null, { timeout: 60000 });

  await page.getByLabel("Menu (course | dish)").fill("To begin | Soto Banjar\nSomething sweet | Es buah");
  await saved();
  await page.waitForFunction(() => document.querySelector("#preview").textContent.includes("Es buah"), null, { timeout: 60000 });
  assert.deepEqual((await readDisk(id)).texts.menu, [["To begin", "Soto Banjar"], ["Something sweet", "Es buah"]]);

  await page.getByLabel("Language").selectOption("id");
  await page.getByText("Keepsake set isn't available in Indonesian yet").waitFor({ timeout: 60000 });

  // no Ghostscript in this server: CMYK is off and says why
  assert.equal(await page.getByLabel("CMYK").isDisabled(), true);
  await page.getByText("Install Ghostscript to export CMYK").waitFor();
  // the keepsake set has no bleed
  assert.equal(await page.getByLabel("Bleed 3 mm").isDisabled(), true);
  await page.getByText("Print on: Warm ivory card, Mahogany card").waitFor();

  await page.getByRole("button", { name: "Export PDF" }).click();
  const files = page.locator("#export-files li");
  await files.first().waitFor({ timeout: 120000 });
  assert.equal(await files.count(), 1);
  assert.match(await files.first().textContent(), /keepsake-set-f4-\d{8}-\d{4}\.pdf/);
  // Open folder is Windows only; this server isn't on Windows
  if (process.platform !== "win32") assert.equal(await page.getByRole("button", { name: /Open folder/ }).count(), 0);
});

test("a photo uploaded before an edit is still listed after the next save", { timeout: 120000 }, async () => {
  const id = await createCouple("Ayu", "Bagus");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Ayu & Bagus" }).waitFor();
  await page.getByLabel("Add photos").setInputFiles(path.join(repoRoot, "img", "location.png"));
  await page.locator("#photos img").first().waitFor();
  await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue").fill("Gedung Serbaguna");
  await saved();
  const disk = await readDisk(id);
  assert.equal(disk.events[1].venue, "Gedung Serbaguna");
  assert.deepEqual(disk.photos, ["location.png"]);
});

test("a failed save keeps the edit, blocks leaving and can be tried again", { timeout: 120000 }, async () => {
  const id = await createCouple("Sinta", "Raka");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Sinta & Raka" }).waitFor();
  const url = page.url();
  const block = (route) => (route.request().method() === "PUT"
    ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Disk is full" }) })
    : route.continue());
  await page.route(`**/api/projects/${id}`, block);
  await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue").fill("Balai Kota");
  await page.locator("#save-status", { hasText: "Not saved: Disk is full" }).waitFor();
  assert.ok(await page.getByRole("button", { name: "Try again" }).isVisible());

  await page.evaluate(() => { window.stillHere = true; });
  await page.getByRole("link", { name: /Couples/ }).click();
  await page.locator("#save-status", { hasText: "Your changes are still here" }).waitFor();
  // The click handler shows this message only on the branch that doesn't navigate, and the
  // link's own navigation was prevented before it: same document, same URL.
  assert.equal(await page.evaluate(() => window.stillHere), true);
  assert.equal(page.url(), url);
  assert.equal((await readDisk(id)).events[1].venue, "");

  await page.unroute(`**/api/projects/${id}`, block);
  await page.getByRole("button", { name: "Try again" }).click();
  await saved();
  assert.equal(await page.getByRole("button", { name: "Try again" }).isVisible(), false);
  assert.equal((await readDisk(id)).events[1].venue, "Balai Kota");
});

test("a save refused because another window changed the couple keeps the edit and says so", { timeout: 120000 }, async () => {
  const id = await createCouple("Lala", "Bima");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Lala & Bima" }).waitFor();
  // another window archives the couple, so this page's copy is now stale
  assert.equal((await fetch(`${base}/api/projects/${id}/archive`, { method: "POST", headers: J, body: JSON.stringify({ archived: true }) })).status, 200);
  const venue = page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue");
  await venue.fill("Gedung Lama");
  await page.locator("#save-status", { hasText: "Not saved: This couple was changed in another window. Reload to see the latest." }).waitFor();
  assert.equal(await venue.inputValue(), "Gedung Lama");
  const disk = await readDisk(id);
  assert.equal(disk.events[1].venue, "");
  assert.equal(disk.archived, true);

  // after a reload the page has the latest copy and saves normally again
  await page.reload();
  await page.getByRole("heading", { name: "Lala & Bima" }).waitFor();
  await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue").fill("Gedung Baru");
  await saved();
  await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue").fill("Gedung Baru 2");
  await saved();
  assert.equal((await readDisk(id)).events[1].venue, "Gedung Baru 2");
  assert.equal((await readDisk(id)).archived, true);
});

test("copy has no middle-dot joins", async () => {
  const id = await createCouple("Dewi", "Arif");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.waitForFunction(() => /sheets?$/.test(document.querySelector(".piece-meta")?.textContent || ""), null, { timeout: 60000 });
  assert.match(await page.locator(".piece-meta").textContent(), /^F4 paper, \d+ sheets?$/);
  await page.getByRole("radio", { name: "F4, 215 × 330 mm" }).waitFor();
  assert.ok(!(await page.locator("body").innerText()).includes("·"));
});

test("reveal opens only files inside the project's exports folder", async () => {
  const id = await createCouple("Rina", "Dodi");
  const dir = path.join(dataDir, "projects", id, "exports");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "a.pdf"), "%PDF");
  const reveal = (file) => fetch(`${base}/api/projects/${id}/reveal`, { method: "POST", headers: J, body: JSON.stringify({ file }) });

  let r = await reveal("../project.json");
  assert.equal(r.status, 400);
  r = await reveal("exports/../project.json");
  assert.equal(r.status, 400);
  r = await reveal(path.join(dataDir, "projects", id, "project.json"));
  assert.equal(r.status, 400);
  r = await reveal("exports/missing.pdf");
  assert.equal(r.status, 404);
  assert.deepEqual(revealed, []);

  r = await reveal("exports/a.pdf");
  assert.equal(r.status, 200);
  assert.deepEqual(revealed, [path.join(dir, "a.pdf")]);

  const sys = await (await fetch(`${base}/api/system`)).json();
  assert.equal(sys.platform, process.platform);
});
