// Ported from studio/test/poster-banner.test.js: the cases that need a browser, an export or the
// reference PDFs, with their assertions and limits unchanged. The engine-only cases are in
// src/themes/sunflower/pieces/poster-banner.test.js.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import { resolveTexts } from "../src/engine/project.js";
import { theme } from "./sunflower.js";
import { J, baseOf, exportReq, startStudio } from "./helpers.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";
import { startStatic } from "./static.js";

const poster = theme && theme.pieces.find((p) => p.id === "voting-poster");
const banner = theme && theme.pieces.find((p) => p.id === "welcome-banner");
const MM = 72 / 25.4;

function render(piece, project, options = {}, paperId) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  const paper = typeof piece.paperFor === "function" ? piece.paperFor(options) : piece.papers.find((p) => p.id === (paperId || piece.defaultPaper));
  return piece.render({ project, texts, options, paper, lang: project.lang, theme, assetUrl: (f) => f });
}
let dataDir, srv, stat;
before(async () => {
  srv = await startStudio({ ghostscript: false });
  dataDir = srv.dataDir;
  stat = await startStatic();
});
after(async () => {
  if (stat) await stat.close();
  if (srv) await srv.close();
});

const pdfSize = async (id, body) => {
  const pdf = await PDFDocument.load(await fs.readFile(path.join(dataDir, "projects", id, body.files[0])));
  return { count: pdf.getPageCount(), ...pdf.getPage(0).getMediaBox() };
};

test("export: the banner ignores the studio bleed and follows paperFor; the poster takes it", { timeout: 240000 }, async () => {
  const id = await createProject(srv, putriYoga());
  let r = await exportReq(srv, id, { pieceId: "welcome-banner", paper: "banner", bleed: true, cmyk: false });
  let body = await r.json();
  assert.equal(r.status, 200, body.error);
  assert.match(body.files[0], /^exports\/welcome-banner-banner-\d{8}-\d{4}\.pdf$/, "no -bleed suffix");
  let size = await pdfSize(id, body);
  assert.equal(size.count, 1);
  assert.ok(Math.abs(size.width - 760 * MM) <= 0.5 && Math.abs(size.height - 1010 * MM) <= 0.5, `${size.width} x ${size.height}`);

  // the saved options change the page
  const base = baseOf(srv);
  const p = await (await fetch(base + `/api/projects/${id}`)).json();
  p.pieces = { ...p.pieces, "welcome-banner": { inOrder: false, options: { widthCm: 60, heightCm: 90, bleedMm: 3 } } };
  assert.equal((await fetch(base + `/api/projects/${id}`, { method: "PUT", headers: J, body: JSON.stringify(p) })).status, 200);
  r = await exportReq(srv, id, { pieceId: "welcome-banner", paper: "banner", bleed: false, cmyk: false });
  body = await r.json();
  size = await pdfSize(id, body);
  assert.ok(Math.abs(size.width - 606 * MM) <= 0.5 && Math.abs(size.height - 906 * MM) <= 0.5, `${size.width} x ${size.height}`);
  assert.equal((await exportReq(srv, id, { pieceId: "welcome-banner", paper: "a4", bleed: false })).status, 400, "paper id is not a choice");

  r = await exportReq(srv, id, { pieceId: "voting-poster", paper: "a3", bleed: true, cmyk: false });
  body = await r.json();
  assert.equal(r.status, 200, body.error);
  size = await pdfSize(id, body);
  assert.ok(Math.abs(size.width - 313 * MM) <= 0.5 && Math.abs(size.height - 436 * MM) <= 0.5, `${size.width} x ${size.height}`);
  r = await exportReq(srv, id, { pieceId: "voting-poster", paper: "a2", bleed: false, cmyk: false });
  size = await pdfSize(id, await r.json());
  assert.ok(Math.abs(size.width - 420 * MM) <= 1 && Math.abs(size.height - 594 * MM) <= 1, `${size.width} x ${size.height}`);
});

test("parity: poster A3 matches voting-poster.html", { timeout: 240000, skip: parityReady }, async () => {
  const id = await createProject(srv, putriYoga());
  const studio = await studioPdf(srv, id, { pieceId: "voting-poster", paper: "a3" });
  const reference = await referencePdf("voting-poster.html");
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference);
  console.log(`voting poster parity: worst ${(cmp.worst * 100).toFixed(3)}% over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [1, 1]);
  assert.ok(cmp.ink[0] > 0.02, "the poster looks blank");
  assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});

test("parity: banner at the defaults matches wedding-banner-final.html", { timeout: 300000, skip: parityReady }, async () => {
  const id = await createProject(srv, putriYoga());
  const studio = await studioPdf(srv, id, { pieceId: "welcome-banner", paper: "banner" });
  const reference = await referencePdf("wedding-banner-final.html");
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference, { dpi: 20 });
  console.log(`welcome banner parity: worst ${(cmp.worst * 100).toFixed(3)}% over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [1, 1]);
  assert.ok(cmp.ink[0] > 0.02, "the banner looks blank");
  assert.ok(cmp.worst <= 0.01, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});

test("fit squeezes a long parents line and a long question (browser)", { timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${stat.url}/`);
    const out = await page.evaluate(async ({ bannerHtml, bannerCss, posterHtml, posterCss }) => {
      const { default: ban } = await import("/src/themes/sunflower/pieces/welcome-banner.js");
      const { default: pos } = await import("/src/themes/sunflower/pieces/voting-poster.js");
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/themes/sunflower/fonts.css";
      document.head.appendChild(link);
      await new Promise((r) => (link.onload = r));
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
      const make = (css, html) => {
        const d = document.createElement("div");
        document.body.appendChild(d);
        const root = d.attachShadow({ mode: "open" });
        root.innerHTML = `<style>${css}</style>${html}`;
        return root;
      };
      const b = make(bannerCss, bannerHtml);
      const before = getComputedStyle(b.querySelector(".b2")).fontSize;
      ban.fit(b);
      const p = make(posterCss, posterHtml);
      pos.fit(p);
      return { before, after: b.querySelector(".b2").style.fontSize, g: b.querySelector(".g2").style.fontSize, squeezed: [...p.querySelectorAll(".ql")].map((t) => t.hasAttribute("textLength")) };
    }, {
      bannerHtml: render(banner, putriYoga({ longNames: true, project: { couple: { groom: { father: "Priyo Gunawan Sasmita Wijaya Kusuma Atmaja", mother: "Nani Elliawati Binti Haji Abdul" } } } })).pages[0].html,
      bannerCss: banner.css,
      posterHtml: render(poster, putriYoga({ project: { texts: { "votingPoster.questions": ["sabar?", "yang paling pandai memasak segala macam masakan?"] } } })).pages[0].html,
      posterCss: poster.css,
    });
    assert.ok(out.after && parseFloat(out.after) < parseFloat(out.before), `banner font ${out.before} -> ${out.after}`);
    assert.equal(out.after, out.g, "both parent blocks share one size");
    assert.deepEqual(out.squeezed, [false, true]);
  } finally {
    await browser.close();
  }
});
