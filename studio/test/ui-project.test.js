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
  // the keepsake set now prints in Indonesian
  await page.waitForFunction(() => document.querySelector("#preview").textContent.includes("Susunan acara"), null, { timeout: 60000 });
  assert.equal(await page.getByText("isn't available in Indonesian").count(), 0);

  // no Ghostscript in this server: CMYK is off and says why
  assert.equal(await page.getByLabel("CMYK").isDisabled(), true);
  await page.getByText("Install Ghostscript to export CMYK").waitFor();
  // the keepsake set has no bleed
  assert.equal(await page.getByLabel("Bleed 3 mm").isDisabled(), true);
  await page.getByText("Print on: White card, Mahogany card").waitFor();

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
  await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue", { exact: true }).fill("Gedung Serbaguna");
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
  await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue", { exact: true }).fill("Balai Kota");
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
  const venue = page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue", { exact: true });
  await venue.fill("Gedung Lama");
  await page.locator("#save-status", { hasText: "Not saved: This couple was changed in another window. Reload to see the latest." }).waitFor();
  assert.equal(await venue.inputValue(), "Gedung Lama");
  const disk = await readDisk(id);
  assert.equal(disk.events[1].venue, "");
  assert.equal(disk.archived, true);

  // after a reload the page has the latest copy and saves normally again
  await page.reload();
  await page.getByRole("heading", { name: "Lala & Bima" }).waitFor();
  await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue", { exact: true }).fill("Gedung Baru");
  await saved();
  await page.getByRole("group", { name: /Resepsi/ }).getByLabel("Venue", { exact: true }).fill("Gedung Baru 2");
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

test("parents, nicknames, families, religious options and venue map are kept after a reload", { timeout: 120000 }, async () => {
  const id = await createCouple("Dewi", "Arga");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Dewi & Arga" }).waitFor();
  const bride = page.getByRole("group", { name: "Bride" });
  await bride.getByLabel("Father").fill("Bapak Samsi");
  await bride.getByLabel("Mother").fill("Ibu Rina");
  await bride.getByLabel("Nickname", { exact: true }).fill("Dede");
  await bride.getByLabel("Nickname intro (e.g. biasa disapa)").fill("biasa disapa");
  assert.equal(await page.getByLabel("Parents").count(), 0);

  const families = page.getByRole("group", { name: "Families" });
  await families.getByRole("button", { name: "Add a family" }).click();
  await families.getByLabel("Family 1", { exact: true }).fill("Keluarga Besar Samsi");
  await families.getByRole("button", { name: "Add a family" }).click();
  await families.getByLabel("Family 2", { exact: true }).fill("Keluarga Besar Arga");
  await families.getByRole("button", { name: "Add a family" }).click();
  await families.getByLabel("Family 3", { exact: true }).fill("temp");
  await families.getByRole("button", { name: "Remove family 3" }).click();
  assert.equal(await families.getByLabel("Family 3", { exact: true }).count(), 0);

  await page.getByLabel("Bismillah").check();
  await page.getByLabel("Islamic greetings and verse").check();

  const resepsi = page.getByRole("group", { name: /Resepsi/ });
  await resepsi.getByLabel("Venue map image").setInputFiles(path.join(repoRoot, "img", "location.png"));
  await resepsi.getByText("location.png").waitFor();
  await saved();

  const disk = await readDisk(id);
  assert.equal(disk.couple.bride.father, "Bapak Samsi");
  assert.equal(disk.couple.bride.mother, "Ibu Rina");
  assert.equal(disk.couple.bride.nickname, "Dede");
  assert.equal(disk.couple.bride.nicknamePrefix, "biasa disapa");
  assert.deepEqual(disk.families, ["Keluarga Besar Samsi", "Keluarga Besar Arga"]);
  assert.deepEqual(disk.religious, { bismillah: true, islamic: true });
  assert.equal(disk.events[1].map, "location.png");
  assert.deepEqual(disk.photos, [], "a map upload is not a photo");

  await page.reload();
  await page.getByRole("heading", { name: "Dewi & Arga" }).waitFor();
  const bride2 = page.getByRole("group", { name: "Bride" });
  assert.equal(await bride2.getByLabel("Father").inputValue(), "Bapak Samsi");
  assert.equal(await bride2.getByLabel("Nickname", { exact: true }).inputValue(), "Dede");
  assert.equal(await page.getByRole("group", { name: "Families" }).getByLabel("Family 2", { exact: true }).inputValue(), "Keluarga Besar Arga");
  assert.equal(await page.getByLabel("Islamic greetings and verse").isChecked(), true);
  await page.getByRole("group", { name: /Resepsi/ }).getByText("location.png").waitFor();
});

test("a location QR upload is not added to the photos", { timeout: 120000 }, async () => {
  const id = await createCouple("Lia", "Bayu");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Lia & Bayu" }).waitFor();
  const resepsi = page.getByRole("group", { name: /Resepsi/ });
  await resepsi.getByLabel("Upload a location QR").setInputFiles(path.join(repoRoot, "img", "location.png"));
  await resepsi.locator(".qr select").selectOption("location.png");
  await saved();
  const disk = await readDisk(id);
  assert.equal(disk.events[1].qr, "location.png");
  assert.deepEqual(disk.photos, []);
});

test("an HTML page (wish cards) scales to the preview width and shows full size on request", { timeout: 120000 }, async () => {
  const id = await createCouple("Nia", "Dimas");
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Nia & Dimas" }).waitFor();
  await page.getByRole("button", { name: "Wish cards" }).click();
  await page.waitForFunction(() => document.querySelectorAll("#preview .page").length === 46, null, { timeout: 60000 });
  const measure = () => page.evaluate(() => {
    const preview = document.querySelector("#preview").getBoundingClientRect();
    const div = document.querySelector("#preview .page");
    const inner = div.shadowRoot.querySelector(".wc-page").getBoundingClientRect();
    const outer = div.getBoundingClientRect();
    return { preview: preview.width, outer: outer.width, outerH: outer.height, innerW: inner.width, innerH: inner.height, innerRight: inner.right, outerRight: outer.right };
  });
  await page.waitForTimeout(300);
  const fitted = await measure();
  const MMPX = 96 / 25.4;
  assert.ok(fitted.outer < 297 * MMPX && fitted.outer <= fitted.preview, `page ${fitted.outer} in preview ${fitted.preview}`);
  assert.ok(Math.abs(fitted.innerW - fitted.outer) < 1.5, `content ${fitted.innerW} vs page ${fitted.outer}`);
  assert.ok(Math.abs(fitted.innerH - fitted.outerH) < 1.5, `content ${fitted.innerH} vs page ${fitted.outerH}`);
  assert.ok(fitted.innerRight <= fitted.outerRight + 1);

  await page.getByLabel("Preview at actual size").check();
  const full = await measure();
  assert.ok(Math.abs(full.innerW - 297 * MMPX) < 1.5, `actual size ${full.innerW}`);
  assert.ok(Math.abs(full.outer - 297 * MMPX) < 1.5);
  await page.getByLabel("Preview at actual size").uncheck();
  assert.ok(Math.abs((await measure()).innerW - fitted.innerW) < 1.5);
  await page.setViewportSize({ width: 1440, height: 900 });
});

test("guest book: style chips carry labels and the shown defaults follow the style", { timeout: 120000 }, async () => {
  const id = await createCouple("Sari", "Bayu");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Sari & Bayu" }).waitFor();
  await page.getByRole("button", { name: "Guest book" }).click();
  const pages = () => page.getByLabel("Inside pages").inputValue();
  const rows = () => page.getByLabel(/^Rows/).inputValue();
  await page.getByRole("radio", { name: "Sign-in" }).waitFor();
  for (const name of ["New", "Minimalist", "Journal", "Prompts", "Sign-in", "Table"]) assert.equal(await page.getByRole("radio", { name, exact: true }).count(), 1, name);
  assert.equal(await pages(), "10");
  assert.equal(await rows(), "3");
  await page.getByRole("radio", { name: "Prompts", exact: true }).check();
  await page.waitForFunction(() => [...document.querySelectorAll("label.field")].find((l) => /Inside pages/.test(l.textContent))?.querySelector("input").value === "15");
  assert.equal(await pages(), "15");
  assert.equal(await rows(), "2");
  await page.getByRole("radio", { name: "Table", exact: true }).check();
  await page.waitForFunction(() => [...document.querySelectorAll("label.field")].find((l) => /Inside pages/.test(l.textContent))?.querySelector("input").value === "10");
  assert.equal(await rows(), "3");
});

test("welcome banner: no paper choice, no bleed control, its own bleed note; poster defaults to A3", { timeout: 120000 }, async () => {
  const id = await createCouple("Rina", "Joko");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Rina & Joko" }).waitFor();
  await page.getByRole("button", { name: "Voting poster" }).click();
  await page.getByRole("radio", { name: /^A3/ }).waitFor();
  assert.equal(await page.getByRole("radio", { name: /^A3/ }).isChecked(), true);
  assert.equal(await page.getByLabel("Bleed 3 mm").count(), 1);

  await page.getByRole("button", { name: "Welcome banner" }).click();
  await page.getByText("This banner has its own bleed").waitFor();
  assert.equal(await page.getByRole("group", { name: "Paper" }).count(), 0, "no paper choice");
  assert.equal(await page.getByLabel("Bleed 3 mm").count(), 0, "no bleed control");
  assert.equal(await page.getByLabel("Width in cm").inputValue(), "75");
  await page.waitForFunction(() => document.querySelectorAll("#preview .page").length === 1, null, { timeout: 60000 });
  const w = () => page.evaluate(() => document.querySelector("#preview .page").shadowRoot.querySelector(".wb-page").style.width);
  assert.equal(await w(), "760mm");
  await page.getByLabel("Width in cm").fill("60");
  await page.waitForFunction(() => document.querySelector("#preview .page")?.shadowRoot?.querySelector(".wb-page")?.style.width === "610mm", null, { timeout: 30000 });
  assert.doesNotMatch(await page.locator(".piece-meta").innerText(), /BANNER paper/);
});

test("flat invitation: nickname style chips and a guest label number text field that saves", { timeout: 120000 }, async () => {
  const id = await createCouple("Dewi", "Arif");
  await page.goto(`${base}/web/project.html?id=${id}`);
  await page.getByRole("heading", { name: "Dewi & Arif" }).waitFor();
  await page.getByRole("button", { name: "Invitation, flat cards" }).click();
  await page.getByRole("radio", { name: "Sticky note" }).waitFor();
  assert.equal(await page.getByRole("radio", { name: "Sticky note" }).isChecked(), true);
  await page.getByRole("radio", { name: "Below the name" }).check();
  await page.getByLabel("Number on the guest label (optional)").fill("12");
  await saved();
  let options;
  for (let i = 0; i < 50; i++) {
    options = ((await readDisk(id)).pieces["invitation-flat"] || {}).options;
    if (options && options.guestLabelNumber === "12") break;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.deepEqual(options, { nicknameStyle: "below", guestLabelNumber: "12" });
});
