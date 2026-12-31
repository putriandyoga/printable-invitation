// Ported from studio/test/keepsake-props.test.js: the cases that need a browser, an export or the
// reference PDFs, with their assertions and limits unchanged. The engine-only cases are in
// src/themes/sunflower/pieces/keepsake-props.test.js.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { baseOf, startStudio } from "./helpers.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

// The page's own data: the source writes the relation in lower case after the first word.
const sourceProject = (over = {}) => putriYoga({
  islamic: true, bismillah: true,
  project: { couple: { bride: { relation: "Putri sulung" }, groom: { relation: "Putra bungsu" } } },
  ...over,
});

let dataDir, srv;
before(async () => {
  srv = await startStudio({ ghostscript: false });
  dataDir = srv.dataDir;
});
after(async () => {
  if (srv) await srv.close();
});

test("the Arabic bismillah renders with Amiri", { timeout: 120000 }, async () => {
  const id = await createProject(srv, sourceProject());
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${baseOf(srv)}/print/${id}/keepsake-props?paper=a4`);
    await page.waitForFunction(() => window.__printReady || window.__printError, null, { timeout: 60000 });
    const out = await page.evaluate(() => {
      const el = [...document.querySelectorAll("text")].find((t) => /[؀-ۿ]/.test(t.textContent));
      return {
        error: window.__printError || "",
        found: !!el,
        width: el ? el.getBBox().width : 0,
        family: el ? getComputedStyle(el).fontFamily : "",
        check: document.fonts.check("16px Amiri"),
        checkArabic: el ? document.fonts.check("700 16px Amiri", el.textContent) : false,
        loaded: [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Amiri" && f.status === "loaded"),
      };
    });
    assert.equal(out.error, "");
    assert.ok(out.found, "the Arabic line is on the page");
    assert.ok(out.width > 0, "the Arabic line has a width");
    assert.match(out.family, /Amiri/);
    assert.equal(out.check, true);
    assert.equal(out.checkArabic, true, "Amiri's Arabic glyphs are loaded");
    assert.equal(out.loaded, true);
  } finally {
    await browser.close();
  }
});

// [page, y of the text (or a [from, to] band), left, right, lines (a wrapped text: one or more)]: the box (inside the card's frame, clear of its flower) each text must stay in
const BOXES = [
  [0, 73, 18.5, 125.5], [0, 101, 18.5, 125.5], // main card names
  [0, 105, 140.5, 201.5], // calendar couple line
  [0, 220, 37, 113], [0, 266, 37, 113], // name tags
  [1, 61, 114, 162], [1, 169, 114, 162], // vows covers
  [2, 118, 17, 99], // quote card couple
  [2, [172, 188], 20, 190], // couple and date ribbon (its baseline follows the fitted size)
  [3, 60, 16, 98], [3, 70, 16, 98], [3, 60, 112, 194], [3, 70, 112, 194], // profiles: short and full names
  [3, [283, 294], 142.5, 197.5, true], // thank-you couple (wrapped, its lines go down from under "you")
  [4, 109, 14, 100], [4, 109, 110, 196], // photo captions
  [4, 220.5, 35, 98], [4, 220.5, 131, 194], // mini tags
];
const longNames = () => sourceProject({
  project: {
    couple: {
      bride: { short: "Kanokwan Sasmita", full: "Kanokwan Sasmita Rahmawati Kusumawardhani", title: "S.Kom., M.Kom." },
      groom: { short: "Muhammad Yoga Adha", full: "Muhammad Yoga Adha Pratama Wijaya Kusuma", title: "S.Kom., M.T." },
    },
  },
});

test("long names stay inside their cards and tags", { timeout: 120000 }, async () => {
  const id = await createProject(srv, longNames());
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${baseOf(srv)}/print/${id}/keepsake-props?paper=a4`);
    await page.waitForFunction(() => window.__printReady || window.__printError, null, { timeout: 60000 });
    const found = await page.evaluate((boxes) => {
      const pages = [...document.querySelectorAll("#out > .page > svg")];
      return boxes.map(([p, y, left, right]) => {
        const texts = [...pages[p].querySelectorAll("text")].filter((t) => {
          const ty = Number(t.getAttribute("y"));
          return Array.isArray(y) ? ty > y[0] && ty < y[1] : ty === y;
        });
        return texts.map((t) => { const b = t.getBBox(); return { p, y, left, right, x0: b.x, x1: b.x + b.width, text: t.textContent }; })
          .filter((b) => b.x0 < right && b.x1 > left); // the text in this box's column
      });
    }, BOXES);
    found.forEach((list, i) => {
      if (BOXES[i][4]) assert.ok(list.length >= 1, `a text at box ${JSON.stringify(BOXES[i])}`);
      else assert.equal(list.length, 1, `one text at box ${JSON.stringify(BOXES[i])}`);
      for (const b of list) assert.ok(b.x0 >= b.left && b.x1 <= b.right, `page ${b.p + 1} "${b.text}" spans ${b.x0.toFixed(1)}..${b.x1.toFixed(1)}, box ${b.left}..${b.right}`);
    });
  } finally {
    await browser.close();
  }
});

// The old project screen listed the choices as radios; the new Pieces tab shows chips and photo
// thumbnails as toggle buttons (aria-pressed) in the same "Photo frame" groups. The photos are
// listed pre-wedding first, so each carries "(pre-wedding)" (the store's default role).
test("the photo choices list the project's photos", { timeout: 120000 }, async () => {
  const p = sourceProject({ lang: "en", project: { photos: ["beach.png", "garden.png"] } });
  const id = await createProject(srv, p);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${baseOf(srv)}/couples/${id}?tab=pieces`);
    await page.getByRole("heading", { name: "Putri & Yoga" }).waitFor();
    await page.getByRole("listitem", { name: "Keepsake props", exact: true }).getByRole("button").first().click();
    const group = page.getByRole("group", { name: "Photo frame 1" });
    await group.waitFor();
    const labels = await group.getByRole("button").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") || e.textContent));
    assert.deepEqual(labels, ["First photo", "Empty frame", "beach.png (pre-wedding)", "garden.png (pre-wedding)"]);
    assert.equal(await group.getByRole("button", { name: "First photo" }).getAttribute("aria-pressed"), "true");
    await page.getByRole("group", { name: "Photo frame 2" }).getByRole("button", { name: "beach.png (pre-wedding)" }).click();
    let options;
    for (let i = 0; i < 50; i++) {
      const disk = JSON.parse(await fs.readFile(path.join(dataDir, "projects", id, "project.json"), "utf8"));
      options = (disk.pieces["keepsake-props"] || {}).options;
      if (options && options.photo2 === "beach.png") break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(options.photo2, "beach.png");
  } finally {
    await browser.close();
  }
});

test("parity: the six sheets match keepsake-props.html", { timeout: 240000, skip: parityReady }, async () => {
  const id = await createProject(srv, sourceProject());
  const studio = await studioPdf(srv, id, { pieceId: "keepsake-props", paper: "a4" });
  const reference = await referencePdf("keepsake-props.html");
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference);
  console.log(`keepsake-props parity: worst ${(cmp.worst * 100).toFixed(3)}% (${cmp.diffs.map((d) => (d * 100).toFixed(3)).join(", ")}) over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [6, 6]);
  assert.ok(cmp.ink.every((i) => i > 0.02), "a sheet looks blank");
  assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});
