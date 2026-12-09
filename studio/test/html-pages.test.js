import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import { startServer } from "../server/http.js";
import { J, baseOf, exportReq } from "./helpers.js";

const themesDir = fileURLToPath(new URL("./fixtures/themes", import.meta.url));
const MM = 72 / 25.4;
let srv, browser, dataDir, base;

before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-html-pages-"));
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {}, ghostscript: false });
  base = baseOf(srv);
  browser = await chromium.launch();
});
after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (dataDir) await fs.rm(dataDir, { recursive: true, force: true });
});

async function project(bride = "Putri", patch = {}) {
  const created = await (await fetch(base + "/api/projects", { method: "POST", headers: J, body: JSON.stringify({ themeId: "mini", lang: "en", bride, groom: "Yoga" }) })).json();
  const p = await (await fetch(base + `/api/projects/${created.id}`)).json();
  const r = await fetch(base + `/api/projects/${created.id}`, { method: "PUT", headers: J, body: JSON.stringify({ ...p, ...patch }) });
  assert.equal(r.status, 200);
  return created.id;
}

async function printView(id, bleed = false) {
  const page = await browser.newPage();
  await page.goto(`${base}/web/print.html?project=${id}&piece=html-card&paper=a6${bleed ? "&bleed=1" : ""}`);
  await page.waitForFunction(() => window.__printReady === true || typeof window.__printError === "string");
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
  const page = await printView(await project());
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

test("css stays inside its own shadow root", { timeout: 60000 }, async () => {
  const page = await printView(await project());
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
  const page = await printView(await project());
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
  const page = await printView(await project());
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
  const id = await project();
  const page = await printView(id);
  try {
    const out = await page.evaluate(async (id) => {
      const { renderInto } = await import("/web/print.js");
      const stage = document.createElement("div");
      await renderInto(stage, { project: id, piece: "html-card", paper: "a6" });
      const el = stage.querySelector(".page").shadowRoot.querySelector("[data-fit]");
      return { width: Number(el.dataset.width), connected: stage.isConnected };
    }, id);
    assert.ok(out.width > 300, `width seen by fit: ${out.width}`);
    assert.equal(out.connected, false);
  } finally {
    await page.close();
  }
});

test("couple text prints as text, never as markup", { timeout: 60000 }, async () => {
  const evil = `<img src=x onerror="window.__xss=1">`;
  const page = await printView(await project(evil));
  try {
    assert.equal(await page.evaluate(() => document.querySelector("#out .page").shadowRoot.querySelector("h1").textContent), `Join us ${evil}`);
    assert.equal(await page.evaluate(() => window.__xss), undefined);
    assert.equal(await page.evaluate(() => document.querySelector("#out .page").shadowRoot.querySelectorAll("img").length), 0);
  } finally {
    await page.close();
  }
});

test("a photo inside a shadow root that fails to load is a warning", { timeout: 60000 }, async () => {
  const page = await printView(await project("Putri", { photos: ["missing.jpg"] }));
  try {
    assert.ok((await page.evaluate(() => window.__printWarnings)).includes("A photo didn't load: missing.jpg"));
  } finally {
    await page.close();
  }
});

test("bleed frames an HTML page in the print view", { timeout: 60000 }, async () => {
  const page = await printView(await project(), true);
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

test("the export PDF of an HTML piece has its pages at the page size", { timeout: 120000 }, async () => {
  const id = await project();
  for (const [bleed, w, h] of [[false, 105, 148], [true, 121, 164]]) {
    const r = await exportReq(srv, id, { pieceId: "html-card", paper: "a6", bleed, cmyk: false });
    assert.equal(r.status, 200);
    const body = await r.json();
    const pdf = await PDFDocument.load(await fs.readFile(path.join(dataDir, "projects", id, body.files[0])));
    assert.equal(pdf.getPageCount(), 2);
    for (const pg of pdf.getPages()) {
      const box = pg.getMediaBox();
      assert.ok(Math.abs(box.width - w * MM) <= 0.5 && Math.abs(box.height - h * MM) <= 0.5, `${box.width} x ${box.height}`);
    }
  }
});
