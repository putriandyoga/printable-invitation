// Ported from studio/test/invitation-flat.test.js: the cases that need a browser, an export or the
// reference PDFs, with their assertions and limits unchanged. The engine-only cases are in
// src/themes/sunflower/pieces/invitation-flat.test.js.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { chromium } from "playwright";
import { resolveTexts } from "../src/engine/project.js";
import { theme } from "./sunflower.js";
import { startStudio, images } from "./helpers.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";
import { startStatic } from "./static.js";

const MAP = path.join(images, "putri-yoga-map.png");
const piece = theme && theme.pieces.find((p) => p.id === "invitation-flat");

function render(project, options = {}, paperId = "a4") {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  const paper = piece.papers.find((p) => p.id === paperId);
  return piece.render({ project, texts, options, paper, lang: project.lang, theme, assetUrl: (f) => `/photos/${f}` });
}
const full = () => putriYoga({ nickname: "Kano-kano", islamic: true, bismillah: true, map: "putri-yoga-map.png" });

let srv, stat;
before(async () => {
  srv = await startStudio();
  stat = await startStatic();
});
after(async () => {
  if (stat) await stat.close();
  if (srv) await srv.close();
});

test("long names: before fit the back overflows; fit shrinks it (--k < 1) and no fitted text spills (browser)", { timeout: 120000 }, async () => {
  const p = putriYoga({ nickname: "Kano-kano", islamic: true, bismillah: true, longNames: true, map: "putri-yoga-map.png",
    project: {
      couple: {
        bride: { full: "Putri Nabella Anggraini Kusumawardhani Saputri Rahmawati Ningsih", title: "S.Kom., M.Kom.", father: "Samsi Abdurrahman Hidayatullah Wicaksono (Anci Bengkel)", mother: "Rusinah Binti Haji Abdul Karim Sulaiman" },
        groom: { full: "Muhammad Yoga Adha Pratama Wijaya Kusuma Atmaja Hadiningrat", title: "S.Kom., M.T.", father: "Priyo Gunawan Sasmita Wijaya Kusuma Atmaja", mother: "Nani Elliawati Binti Haji Abdul Rahman Hakim" },
      },
    } });
  p.events = p.events.map((e) => ({ ...e, venue: "Gedung Serbaguna Kediaman Keluarga Besar Mempelai Wanita" }));
  const html = render(p).pages[1].html;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${stat.url}/`);
    const out = await page.evaluate(async ({ html }) => {
      const { default: inv } = await import("/src/themes/sunflower/pieces/invitation-flat.js");
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/themes/sunflower/fonts.css";
      document.head.appendChild(link);
      await new Promise((r) => (link.onload = r));
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
      const d = document.createElement("div");
      document.body.appendChild(d);
      const root = d.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${inv.css}</style>${html}`;
      const MM = 96 / 25.4;
      // fitBack's own test: the announcement's children plus 2 mm gaps within the area
      const overflows = () => [...root.querySelectorAll(".bk-top")].map((top) => {
        const kids = [...top.children];
        return kids.reduce((a, c) => a + c.offsetHeight, 0) + (kids.length - 1) * 2 * MM > top.clientHeight || top.scrollHeight > top.clientHeight + 1;
      });
      const venueSpills = () => [...root.querySelectorAll(".venue")].some((v) => v.scrollWidth > v.clientWidth + 1);
      const before = { over: overflows(), venueSpills: venueSpills() };
      inv.fit(root);
      const fitted = [...root.querySelectorAll("[data-fit]")].map((el) => ({
        text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth || el.parentElement.clientWidth,
        size: parseFloat(el.style.fontSize), max: parseFloat(el.dataset.max), min: parseFloat(el.dataset.min), wrap: el.classList.contains("wrap"),
        inColumn: (() => { const r = el.getBoundingClientRect(); const c = el.parentElement.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; })(),
      }));
      const ks = [...root.querySelectorAll(".bk")].map((b) => b.style.getPropertyValue("--k"));
      return { before, after: overflows(), fitted, ks };
    }, { html });
    assert.deepEqual(out.before.over, [true, true], "the long names overflow the announcement before fit");
    assert.equal(out.before.venueSpills, true, "the long venue is wider than its column before fit");
    assert.deepEqual(out.after, [false, false], "after fit the announcement fits its area");
    for (const k of out.ks) assert.ok(parseFloat(k) < 1 && parseFloat(k) >= 0.7, `--k ${k} shrinks the text, not below 0.7`);
    assert.ok(out.fitted.length >= 8, "dates, times and venues are fitted");
    for (const f of out.fitted) {
      assert.ok(f.size <= f.max && f.size >= f.min - 0.31, `${f.text}: ${f.size} mm outside ${f.min}..${f.max}`);
      if (f.wrap) {
        assert.ok(f.inColumn, `${f.text} wraps inside its column`);
        continue;
      }
      assert.ok(f.sw <= f.cw + 1, `${f.text}: ${f.sw} > ${f.cw}`);
    }
    const venues = out.fitted.filter((f) => f.text.startsWith("Gedung"));
    assert.equal(venues.length, 2);
    for (const v of venues) assert.ok(v.size < v.max && v.wrap, "the long venue shrinks to its minimum, then wraps");
  } finally {
    await browser.close();
  }
});

for (const [paper, setup] of [
  ["a4", undefined],
  ["f4", async (page) => {
    await page.click('#paperTabs [data-paper="f4"]');
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }],
]) {
  test(`parity: ${paper.toUpperCase()} front and back match aa-undangan-bigger.html`, { timeout: 240000, skip: parityReady }, async () => {
    const id = await createProject(srv, full(), { assets: [["putri-yoga-map.png", MAP]] });
    const studio = await studioPdf(srv, id, { pieceId: "invitation-flat", paper });
    const reference = await referencePdf("aa-undangan-bigger.html", { setup });
    assert.deepEqual(reference.blocked, []);
    const cmp = await comparePdfs(studio, reference);
    console.log(`invitation-flat ${paper} parity: worst ${(cmp.worst * 100).toFixed(3)}% (${cmp.diffs.map((d) => (d * 100).toFixed(3)).join(", ")}) over pages ${cmp.pages.join(" vs ")}`);
    assert.deepEqual(cmp.pages, [2, 2]);
    assert.ok(cmp.ink.every((i) => i > 0.02), "a side looks blank");
    assert.ok(cmp.worst <= 0.015, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
  });
}
