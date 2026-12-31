// End to end, through the real UI of the built studio (next start, its own data folder): a new
// couple on Hydrangea Blue with the names and Resepsi only, a photo, three pieces ticked with the
// photo chosen for the photo prints, an export that lists three PDFs, and a reload that keeps
// every value. Every wait is on a UI state (a heading, a "Saved" status, a list item), never a
// fixed delay.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { fixtures, projectFolder, startStudio } from "./helpers.js";

const PHOTO = path.join(fixtures, "couple-photo.jpg");
const PIECES = ["Invitation", "Brochure", "Photo prints"];
const WAIT = { timeout: 60000 };

let srv, browser;

before(async () => {
  srv = await startStudio({ ghostscript: false });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await srv?.close();
});

// The autosave has caught up: the header says "Saved" and nothing is waiting.
async function saved(page) {
  await page.getByRole("status").filter({ hasText: /^Saved$/ }).waitFor(WAIT);
}

async function openTab(page, name) {
  await page.getByRole("tab", { name, exact: true }).click();
  await page.getByRole("tab", { name, exact: true, selected: true }).waitFor(WAIT);
}

test("new couple to three exported PDFs, and every value survives a reload", { timeout: 300000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    // ---- the couples list starts empty, then the wizard --------------------------------------
    await page.goto(srv.url + "couples");
    await page.getByText("No couples yet").waitFor(WAIT);
    await page.getByRole("button", { name: "New couple" }).click();

    await page.getByRole("heading", { name: "Pick a theme" }).waitFor(WAIT);
    const next = page.getByRole("button", { name: "Next" });
    assert.equal(await next.isDisabled(), true, "Next waits for a theme");
    await page.getByRole("radio", { name: "Hydrangea Blue" }).click();
    await next.click();

    await page.getByRole("heading", { name: "Who is getting married?" }).waitFor(WAIT);
    await page.getByLabel("Bride's short name").fill("Nadia");
    await page.getByLabel("Groom's short name").fill("Bima");
    await page.getByLabel("Language").click();
    await page.getByRole("option", { name: "English" }).click();
    await next.click();

    await page.getByRole("heading", { name: "Pre-wedding photos" }).waitFor(WAIT);
    await page.getByRole("button", { name: "Create couple" }).click();
    await page.waitForURL(/\/couples\/(?!new$)[^/?]+$/, WAIT);
    const id = decodeURIComponent(new URL(page.url()).pathname.split("/").pop());
    await page.getByRole("heading", { level: 1, name: "Nadia & Bima" }).waitFor(WAIT);
    await page.getByText("Theme: Hydrangea Blue").waitFor(WAIT);

    // ---- Details: full names and Resepsi only ---------------------------------------------
    await page.getByRole("group", { name: "Bride", exact: true }).getByLabel("Full name").fill("Nadia Kirana Putri");
    await page.getByRole("group", { name: "Groom", exact: true }).getByLabel("Full name").fill("Bima Satria Wardhana");
    await page.getByRole("radio", { name: "Resepsi only" }).click();
    await page.getByRole("radio", { name: "Resepsi only", checked: true }).waitFor(WAIT);
    await page.getByRole("group", { name: /Akad/ }).waitFor({ state: "detached", ...WAIT });
    await page.getByLabel("Venue", { exact: true }).fill("Gedung Serbaguna Melati");
    await saved(page);

    // ---- Photos: upload the fixture photo ---------------------------------------------------
    await openTab(page, "Photos");
    await page.getByLabel("Choose photos").setInputFiles(PHOTO);
    const roleGroup = page.getByRole("group", { name: /^Role of / });
    await roleGroup.first().waitFor(WAIT);
    const file = (await roleGroup.first().getAttribute("aria-label")).replace(/^Role of /, "");
    assert.match(file, /\.jpg$/);

    // ---- Pieces: tick three, choose the photo for the photo prints ---------------------------
    await openTab(page, "Pieces");
    for (const name of PIECES) {
      // a click, then the saved state: the tick shows once the couple's copy is updated
      await page.getByRole("checkbox", { name: `In this order: ${name}`, exact: true }).click();
      await page.getByRole("checkbox", { name: `In this order: ${name}`, exact: true, checked: true }).waitFor(WAIT);
    }
    await page.getByText(/^3 of \d+ in this order$/).waitFor(WAIT);
    await page.getByRole("listitem", { name: "Photo prints", exact: true }).getByRole("button", { pressed: false }).first().click();
    await page.getByRole("heading", { level: 2, name: "Photo prints" }).waitFor(WAIT);
    const choose = page.getByRole("group", { name: "Photos to print" }).getByRole("button", { name: `${file} (pre-wedding)` });
    await choose.click();
    await page.getByRole("group", { name: "Photos to print" }).getByRole("button", { name: `${file} (pre-wedding)`, pressed: true }).waitFor(WAIT);
    // the live preview has drawn the piece
    await page.getByRole("img", { name: /^Photo prints, page 1 of/ }).waitFor(WAIT);
    await saved(page);

    // The thumbnails and the preview share one document: no SVG id may sit in it unscoped.
    const loose = await page.evaluate(() => document.querySelectorAll("main svg [id]").length);
    assert.equal(loose, 0, "every drawn SVG keeps its ids in its own shadow root");

    // ---- Export: all ticked, three PDFs listed --------------------------------------------
    await openTab(page, "Export");
    const all = page.getByRole("button", { name: "Export all ticked (3)" });
    await all.click();
    await page.getByRole("status").filter({ hasText: "Export finished" }).waitFor({ timeout: 240000 });
    // each PDF is named by its piece and paper; its file name is the row's title
    const pdfs = page.locator('li:has([title$=".pdf"])');
    await pdfs.nth(2).waitFor(WAIT);
    assert.equal(await pdfs.count(), 3);
    const names = await pdfs.evaluateAll((els) => els.map((e) => e.querySelector("[title]").getAttribute("title")));
    for (const prefix of ["invitation-", "brochure-", "photo-prints-"]) {
      assert.ok(names.some((n) => n.startsWith(prefix)), `${prefix}… in ${names.join(", ")}`);
    }
    const plain = await pdfs.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    for (const name of PIECES) assert.ok(plain.some((n) => n.startsWith(`${name}, `)), `${name}, … in ${plain.join("; ")}`);
    for (const name of PIECES) {
      await page.getByRole("button", { name: `Export ${name}` }).filter({ hasText: "Exported" }).waitFor(WAIT);
    }
    const onDisk = (await fs.readdir(path.join(projectFolder(srv, id), "exports"))).filter((f) => f.endsWith(".pdf"));
    assert.equal(onDisk.length, 3, onDisk.join(", "));

    // ---- reload: everything is still there ------------------------------------------------
    await page.reload();
    await page.getByRole("tab", { name: "Export", selected: true }).waitFor(WAIT);
    await page.locator('li:has([title$=".pdf"])').nth(2).waitFor(WAIT);
    assert.equal(await page.locator('li:has([title$=".pdf"])').count(), 3);

    await openTab(page, "Details");
    assert.equal(await page.getByRole("group", { name: "Bride", exact: true }).getByLabel("Short name").inputValue(), "Nadia");
    assert.equal(await page.getByRole("group", { name: "Groom", exact: true }).getByLabel("Short name").inputValue(), "Bima");
    assert.equal(await page.getByRole("group", { name: "Bride", exact: true }).getByLabel("Full name").inputValue(), "Nadia Kirana Putri");
    assert.equal(await page.getByRole("group", { name: "Groom", exact: true }).getByLabel("Full name").inputValue(), "Bima Satria Wardhana");
    await page.getByRole("radio", { name: "Resepsi only", checked: true }).waitFor(WAIT);
    assert.equal(await page.getByLabel("Venue", { exact: true }).inputValue(), "Gedung Serbaguna Melati");
    assert.equal(await page.getByLabel("Venue", { exact: true }).count(), 1, "only the resepsi is listed");

    await openTab(page, "Photos");
    await page.getByRole("group", { name: `Role of ${file}` }).waitFor(WAIT);

    await openTab(page, "Pieces");
    await page.getByText(/^3 of \d+ in this order$/).waitFor(WAIT);
    for (const name of PIECES) {
      assert.equal(await page.getByRole("checkbox", { name: `In this order: ${name}`, exact: true }).isChecked(), true, name);
    }
    await page.getByRole("listitem", { name: "Photo prints", exact: true }).getByRole("button").first().click();
    await page.getByRole("group", { name: "Photos to print" }).getByRole("button", { name: `${file} (pre-wedding)`, pressed: true }).waitFor(WAIT);

    // and on disk
    const saved_ = JSON.parse(await fs.readFile(path.join(projectFolder(srv, id), "project.json"), "utf8"));
    assert.equal(saved_.themeId, "hydrangea");
    assert.equal(saved_.couple.bride.full, "Nadia Kirana Putri");
    assert.deepEqual(saved_.events.map((e) => e.type), ["resepsi"]);
    assert.deepEqual(saved_.photos, [file]);
    assert.deepEqual(saved_.pieces["photo-prints"].options.photos, [file]);
    for (const p of ["invitation", "brochure", "photo-prints"]) assert.equal(saved_.pieces[p].inOrder, true, p);

    assert.deepEqual(errors, [], "no page errors");
  } catch (e) {
    // what the page showed when it failed, for the person reading the test output
    const shot = path.join(os.tmpdir(), `studio-e2e-failure-${Date.now()}.png`);
    await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
    e.message += `\n(screenshot: ${shot})`;
    throw e;
  } finally {
    await page.close();
  }
});
