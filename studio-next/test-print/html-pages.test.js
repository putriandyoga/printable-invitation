// Ported from studio/test/html-pages.test.js. The old suite printed the mini fixture theme through
// its print view; the new print route only knows the installed themes, so each case runs twice
// where it can:
// - "mini": the same engine code the print route runs (renderPages) with the mini fixture theme,
//   loaded as ES modules in the browser, with the old assertions unchanged;
// - "print route": the real /print page of the built studio, with a Sunflower HTML piece.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import { defaultProject } from "../src/engine/project.js";
import { MM, exportReq, openPrint, projectFolder, startStudio, images } from "./helpers.js";
import { createProject, putriYoga } from "./parity.js";
import { startStatic } from "./static.js";

let srv, stat, browser;

before(async () => {
  srv = await startStudio({ ghostscript: false });
  stat = await startStatic();
  browser = await chromium.launch();
});
after(async () => {
  if (browser) await browser.close();
  if (stat) await stat.close();
  if (srv) await srv.close();
});

let n = 0;
function project(bride = "Putri", patch = {}) {
  const p = defaultProject({ themeId: "mini", lang: "en", bride, groom: "Yoga" });
  return { ...p, id: `mini-${++n}`, ...patch };
}

// The mini html-card drawn by renderPages into #out of an empty page, like the old print view.
async function printView(p, bleed = false) {
  const page = await browser.newPage();
  await page.goto(stat.url + "/");
  await page.evaluate(async ({ p, bleed }) => {
    const out = document.createElement("div");
    out.id = "out";
    document.body.appendChild(out);
    try {
      const { renderPages } = await import("/src/engine/renderPages.js");
      const { default: theme } = await import("/fixtures/themes/mini/theme.js");
      const { warnings } = await renderPages(out, { piece: "html-card", project: p, theme, paperId: "a6", bleed });
      window.__printWarnings = warnings;
      window.__printReady = true;
    } catch (e) {
      window.__printError = e.message;
    }
  }, { p, bleed });
  assert.equal(await page.evaluate(() => window.__printError), undefined);
  return page;
}

// Colour of the pixel at (x, y) css px of a page screenshot, decoded in the browser.
async function pixel(page, x, y) {
  const png = (await page.screenshot({ fullPage: true })).toString("base64");
  return page.evaluate(async ({ png, x, y }) => {
    const img = new Image();
    img.src = "data:image/png;base64," + png;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    return [...g.getImageData(x, y, 1, 1).data.slice(0, 3)];
  }, { png, x, y });
}

test("an HTML piece prints at the page size, each page in its own shadow root", { timeout: 60000 }, async () => {
  const page = await printView(project());
  try {
    const boxes = await page.evaluate(() => [...document.querySelectorAll("#out .page")].map((d) => {
      const r = d.getBoundingClientRect();
      return { w: r.width, h: r.height, shadow: !!d.shadowRoot, text: d.shadowRoot && d.shadowRoot.querySelector("h1").textContent };
    }));
    assert.equal(boxes.length, 2);
    const px = 96 / 25.4;
    for (const b of boxes) {
      assert.ok(Math.abs(b.w - 105 * px) < 1 && Math.abs(b.h - 148 * px) < 1, JSON.stringify(b));
      assert.ok(b.shadow);
      assert.equal(b.text, "Join us Putri");
    }
  } finally {
    await page.close();
  }
});

test("print route: an HTML piece prints at the page size, each page in its own shadow root", { timeout: 60000 }, async () => {
  const id = await createProject(srv, putriYoga());
  const page = await openPrint(browser, srv, id, "invitation-flat", { paper: "a4" });
  try {
    assert.equal(await page.evaluate(() => window.__printError), undefined);
    const boxes = await page.evaluate(() => [...document.querySelectorAll("#out .page")].map((d) => {
      const r = d.getBoundingClientRect();
      return { w: r.width, h: r.height, shadow: !!d.shadowRoot, text: d.shadowRoot && d.shadowRoot.textContent };
    }));
    assert.equal(boxes.length, 2);
    const px = 96 / 25.4;
    for (const b of boxes) {
      assert.ok(Math.abs(b.w - 297 * px) < 1 && Math.abs(b.h - 210 * px) < 1, JSON.stringify({ w: b.w, h: b.h }));
      assert.ok(b.shadow);
    }
    assert.ok(boxes[0].text.includes("PUTRI") && boxes[0].text.includes("YOGA"));
    // the print page carries none of the studio's styles
    assert.equal(await page.evaluate(() => document.querySelectorAll('link[rel="stylesheet"]:not([data-theme-fonts])').length), 0);
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).margin), "0px");
  } finally {
    await page.close();
  }
});

test("css stays inside its own shadow root", { timeout: 60000 }, async () => {
  const page = await printView(project());
  try {
    const out = await page.evaluate(() => {
      const probe = document.createElement("p");
      probe.textContent = "app";
      document.body.appendChild(probe);
      const [a, b] = [...document.querySelectorAll("#out .page")].map((d) => d.shadowRoot);
      const color = (el) => getComputedStyle(el).color;
      return { h1: [color(a.querySelector("h1")), color(b.querySelector("h1"))], p1: color(a.querySelector("p")), p2: color(b.querySelector("p")), app: color(probe) };
    });
    assert.deepEqual(out.h1, ["rgb(0, 128, 0)", "rgb(0, 128, 0)"], "piece css applies on every page");
    assert.equal(out.p1, "rgb(255, 0, 0)");
    assert.notEqual(out.p2, "rgb(255, 0, 0)");
    assert.notEqual(out.app, "rgb(255, 0, 0)");
  } finally {
    await page.close();
  }
});

test("the same svg id on two pages resolves per page", { timeout: 60000 }, async () => {
  const page = await printView(project());
  try {
    const points = await page.evaluate(() => [...document.querySelectorAll("#out .page")].map((d) => {
      const r = d.shadowRoot.querySelector("rect").getBoundingClientRect();
      return [Math.round(r.x + r.width / 2), Math.round(r.y + window.scrollY + r.height / 2)];
    }));
    assert.deepEqual(await pixel(page, ...points[0]), [255, 0, 0]);
    assert.deepEqual(await pixel(page, ...points[1]), [0, 0, 255]);
  } finally {
    await page.close();
  }
});

test("fit runs once per page after fonts are ready", { timeout: 60000 }, async () => {
  const page = await printView(project());
  try {
    const marks = await page.evaluate(() => [...document.querySelectorAll("#out .page")].map((d) => {
      const el = d.shadowRoot.querySelector("[data-fit]");
      return [el.dataset.calls, el.dataset.fonts];
    }));
    assert.deepEqual(marks, [["1", "loaded"], ["1", "loaded"]]);
  } finally {
    await page.close();
  }
});

test("fit measures laid-out pages even when rendering into a detached element", { timeout: 60000 }, async () => {
  const p = project();
  const page = await printView(p);
  try {
    const out = await page.evaluate(async (p) => {
      const { renderPages } = await import("/src/engine/renderPages.js");
      const { default: theme } = await import("/fixtures/themes/mini/theme.js");
      const stage = document.createElement("div");
      await renderPages(stage, { project: p, piece: "html-card", paperId: "a6", theme });
      const el = stage.querySelector(".page").shadowRoot.querySelector("[data-fit]");
      return { width: Number(el.dataset.width), connected: stage.isConnected };
    }, p);
    assert.ok(out.width > 300, `width seen by fit: ${out.width}`);
    assert.equal(out.connected, false);
  } finally {
    await page.close();
  }
});

const EVIL = `<img src=x onerror="window.__xss=1">`;

test("couple text prints as text, never as markup", { timeout: 60000 }, async () => {
  const page = await printView(project(EVIL));
  try {
    assert.equal(await page.evaluate(() => document.querySelector("#out .page").shadowRoot.querySelector("h1").textContent), `Join us ${EVIL}`);
    assert.equal(await page.evaluate(() => window.__xss), undefined);
    assert.equal(await page.evaluate(() => document.querySelector("#out .page").shadowRoot.querySelectorAll("img").length), 0);
  } finally {
    await page.close();
  }
});

test("print route: couple text prints as text, never as markup", { timeout: 60000 }, async () => {
  const id = await createProject(srv, putriYoga({ project: { couple: { bride: { short: EVIL, full: EVIL } }, families: [EVIL] } }));
  const page = await openPrint(browser, srv, id, "invitation-flat", { paper: "a4" });
  try {
    assert.equal(await page.evaluate(() => window.__printError), undefined);
    const out = await page.evaluate(() => {
      const roots = [...document.querySelectorAll("#out .page")].map((d) => d.shadowRoot);
      return { imgs: roots.reduce((a, r) => a + r.querySelectorAll("img").length, 0), text: roots.map((r) => r.textContent).join(" "), xss: window.__xss };
    });
    assert.equal(out.xss, undefined);
    assert.equal(out.imgs, 0);
    assert.ok(out.text.includes(EVIL), "the markup is printed as its text");
  } finally {
    await page.close();
  }
});

test("a photo inside a shadow root that fails to load is a warning", { timeout: 60000 }, async () => {
  const page = await printView(project("Putri", { photos: ["missing.jpg"] }));
  try {
    assert.ok((await page.evaluate(() => window.__printWarnings)).includes("A photo didn't load: missing.jpg"));
  } finally {
    await page.close();
  }
});

test("print route: a map that fails to load is a warning in __printReady", { timeout: 60000 }, async () => {
  const id = await createProject(srv, putriYoga({ map: "missing.png" }));
  const page = await openPrint(browser, srv, id, "invitation-flat", { paper: "a4" });
  try {
    const ready = await page.evaluate(() => window.__printReady);
    assert.ok(ready && Array.isArray(ready.warnings), JSON.stringify(ready));
    assert.ok(ready.warnings.includes("A photo didn't load: missing.png"), JSON.stringify(ready.warnings));
  } finally {
    await page.close();
  }
});

test("bleed frames an HTML page in the print view", { timeout: 60000 }, async () => {
  const page = await printView(project(), true);
  try {
    const r = await page.evaluate(() => {
      const d = document.querySelector("#out .page");
      const b = d.getBoundingClientRect();
      const h = d.shadowRoot.querySelector("h1").getBoundingClientRect();
      return { w: b.width, x: h.x - b.x, lines: d.shadowRoot.querySelectorAll("line").length };
    });
    const px = 96 / 25.4;
    assert.ok(Math.abs(r.w - 121 * px) < 1, `width ${r.w}`);
    assert.ok(Math.abs(r.x - 8 * px) < 1, `page offset ${r.x}`);
    assert.equal(r.lines, 8);
  } finally {
    await page.close();
  }
});

test("print route: bleed frames an HTML page (the poster on A4)", { timeout: 60000 }, async () => {
  const id = await createProject(srv, putriYoga());
  const plain = await openPrint(browser, srv, id, "voting-poster", { paper: "a4" });
  const lines = await plain.evaluate(() => document.querySelector("#out .page").shadowRoot.querySelectorAll("line").length);
  await plain.close();
  const page = await openPrint(browser, srv, id, "voting-poster", { paper: "a4", bleed: true });
  try {
    const r = await page.evaluate(() => {
      const d = document.querySelector("#out .page");
      const b = d.getBoundingClientRect();
      return { w: b.width, h: b.height, lines: d.shadowRoot.querySelectorAll("line").length };
    });
    const px = 96 / 25.4;
    assert.ok(Math.abs(r.w - 226 * px) < 1 && Math.abs(r.h - 313 * px) < 1, `size ${r.w} x ${r.h}`);
    assert.equal(r.lines, lines + 8, "eight crop marks");
  } finally {
    await page.close();
  }
});

test("the export PDF of an HTML piece has its pages at the page size", { timeout: 180000 }, async () => {
  const id = await createProject(srv, putriYoga({ map: "putri-yoga-map.png" }), { assets: [["putri-yoga-map.png", path.join(images, "putri-yoga-map.png")]] });
  // invitation-flat (two pages, no bleed) and the voting poster (one page, takes the bleed)
  for (const [pieceId, paper, bleed, w, h, count] of [["invitation-flat", "a5", false, 148, 210, 2], ["voting-poster", "a4", false, 210, 297, 1], ["voting-poster", "a4", true, 226, 313, 1]]) {
    const r = await exportReq(srv, id, { pieceId, paper, bleed, cmyk: false });
    const body = await r.json();
    assert.equal(r.status, 200, body.error);
    const pdf = await PDFDocument.load(await fs.readFile(path.join(projectFolder(srv, id), body.files[0])));
    assert.equal(pdf.getPageCount(), count, pieceId);
    for (const pg of pdf.getPages()) {
      const box = pg.getMediaBox();
      assert.ok(Math.abs(box.width - w * MM) <= 0.5 && Math.abs(box.height - h * MM) <= 0.5, `${pieceId} ${box.width} x ${box.height}`);
    }
  }
});
