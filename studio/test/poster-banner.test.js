import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { chromium } from "playwright";
import { loadThemes } from "../server/themes.js";
import { startServer } from "../server/http.js";
import { resolveTexts } from "../shared/project.js";
import { frame } from "../shared/page.js";
import { J, exportReq, baseOf } from "./helpers.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const themesDir = path.join(here, "..", "themes");
const { themes, errors } = await loadThemes(themesDir);
const theme = themes.find((t) => t.id === "sunflower");
const poster = theme && theme.pieces.find((p) => p.id === "voting-poster");
const banner = theme && theme.pieces.find((p) => p.id === "welcome-banner");
const MM = 72 / 25.4;

function render(piece, project, options = {}, paperId) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  const paper = typeof piece.paperFor === "function" ? piece.paperFor(options) : piece.papers.find((p) => p.id === (paperId || piece.defaultPaper));
  return piece.render({ project, texts, options, paper, lang: project.lang, theme, assetUrl: (f) => f });
}
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|");
const svgText = (html) => (html.match(/<text[^>]*>[\s\S]*?<\/text>/g) || []).map((s) => s.replace(/<[^>]+>/g, " ")).join(" ");
const ENGLISH_BANNED = ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut", "Bapak", "Ibu "];

test("the poster and banner load", () => {
  assert.deepEqual(errors, []);
  assert.ok(poster && banner);
  assert.deepEqual(poster.papers, [{ id: "a4", w: 210, h: 297 }, { id: "a3", w: 297, h: 420 }, { id: "a2", w: 420, h: 594 }]);
  assert.equal(poster.defaultPaper, "a3");
  assert.deepEqual(poster.textKeys, ["votingPoster.title", "votingPoster.subtitle", "votingPoster.questions", "votingPoster.columns"]);
  assert.equal(theme.texts.id["votingPoster.questions"].length, 6);
  assert.deepEqual(theme.texts.id["votingPoster.columns"], ["{bride}", "{groom}"]);
  assert.equal(banner.bleed, "own");
  assert.deepEqual(banner.options.map((o) => [o.key, o.default]), [["widthCm", 75], ["heightCm", 100], ["bleedMm", 5]]);
  assert.deepEqual(banner.textKeys.slice(0, 3), ["banner.greeting", "banner.families", "banner.relations"]);
  assert.deepEqual(banner.papers.map((p) => p.id), ["banner"]);
  assert.equal(typeof banner.paperFor, "function");
});

test("poster pages are 210 x 297, 297 x 420 and 420 x 594", () => {
  for (const [id, w, h] of [["a4", 210, 297], ["a3", 297, 420], ["a2", 420, 594]]) {
    const out = render(poster, putriYoga(), {}, id);
    assert.equal(out.pages.length, 1);
    assert.deepEqual([out.pages[0].w, out.pages[0].h], [w, h], id);
    assert.ok(out.pages[0].html.includes(`width:${w}mm; height:${h}mm`));
  }
});

test("poster content: title, questions, columns, couple and date", () => {
  const html = render(poster, putriYoga()).pages[0].html;
  for (const s of ["Siapa yang lebih…?", "Tempel satu stiker di jawabanmu untuk setiap pertanyaan", "sabar?", "dulu minta maaf?", "pandai memasak?", "sering bikin tertawa?", "tepat waktu?", "hemat?", ">PUTRI<", ">YOGA<", "PUTRI <tspan", "17 JANUARI 2027"]) {
    assert.ok(html.includes(s), `missing ${s}`);
  }
  assert.equal((html.match(/class="ql"/g) || []).length, 6);
  assert.equal((html.match(/stroke-dasharray="1.2 .9"/g) || []).length, 12);
});

test("poster takes 4 to 8 questions from the texts and warns on none", () => {
  const p = putriYoga({ project: { texts: { "votingPoster.questions": ["a?", "b?", "c?", "d?", "e?", "f?", "g?", "h?", "i?", ""] } } });
  assert.equal((render(poster, p).pages[0].html.match(/class="ql"/g) || []).length, 8);
  const none = render(poster, putriYoga({ project: { texts: { "votingPoster.questions": [] } } }));
  assert.ok(none.warnings.some((w) => /question/i.test(w)));
});

test("banner is 75 x 100 cm with 5 mm bleed: a 760 x 1010 mm page", () => {
  const out = render(banner, putriYoga());
  assert.deepEqual([out.pages[0].w, out.pages[0].h], [760, 1010]);
  assert.ok(out.pages[0].html.includes("width:760mm; height:1010mm"));
  assert.ok(out.pages[0].html.includes("scale(1.18859)"), "k = min(750/631, 1000/841)");
});

test("paperFor sizes the page from the options; renderInto's paper is that page", () => {
  assert.deepEqual(banner.paperFor({}), { id: "banner", w: 760, h: 1010 });
  assert.deepEqual(banner.paperFor({ widthCm: 60, heightCm: 90, bleedMm: 3 }), { id: "banner", w: 606, h: 906 });
  assert.deepEqual(banner.paperFor({ widthCm: "x", heightCm: 1000, bleedMm: -4 }), { id: "banner", w: 750, h: 3000 });
  const out = render(banner, putriYoga(), { widthCm: 60, heightCm: 90, bleedMm: 3 });
  assert.deepEqual([out.pages[0].w, out.pages[0].h], [606, 906]);
  assert.ok(out.pages[0].html.includes("width:606mm; height:906mm"));
});

test("banner parents: Bapak and Ibu, blank parts left out", () => {
  const html = render(banner, putriYoga()).pages[0].html;
  for (const s of ["Putri Sulung dari<br>Bapak Samsi (Anci Bengkel) dan Ibu Rusinah", "Putra Bungsu dari<br>Bapak Priyo Gunawan dan Ibu Nani Elliawati", "Selamat Datang", "Para Tamu Undangan Pernikahan", "17 JANUARI 2027", ">PUTRI<", ">YOGA<"]) {
    assert.ok(html.includes(s), `missing ${s}`);
  }
  const noMother = render(banner, putriYoga({ project: { couple: { bride: { father: "Samsi", mother: "" } } } })).pages[0].html;
  assert.ok(noMother.includes("Putri Sulung dari<br>Bapak Samsi<"), "father only");
  assert.ok(!noMother.includes("Bapak Samsi dan"), "no dangling dan");
  const noFather = render(banner, putriYoga({ project: { couple: { bride: { father: "  ", mother: "Rusinah" } } } })).pages[0].html;
  assert.ok(noFather.includes("<br>Ibu Rusinah<"));
  assert.ok(!noFather.includes("Bapak  "));
  const none = render(banner, putriYoga({ project: { couple: { bride: { father: "", mother: "", relation: "" } } } })).pages[0].html;
  assert.ok(none.includes('<span data-max="510"></span>'));
});

test("banner keeps its own darker sunflower colours", () => {
  const html = render(banner, putriYoga()).pages[0].html;
  assert.ok(html.includes("#D9A441") && html.includes("#F6C945"));
  assert.ok(!html.includes("#F4B731") && !html.includes("#FFDB3D"));
  const p = render(poster, putriYoga()).pages[0].html;
  assert.ok(p.includes("#F4B731") && p.includes("#FFDB3D"));
});

test("English prints no Indonesian", () => {
  const en = putriYoga({ lang: "en" });
  const pHtml = render(poster, en).pages[0].html;
  const bHtml = render(banner, en).pages[0].html;
  for (const html of [pHtml, bHtml]) {
    const text = plain(html) + svgText(html);
    for (const w of ENGLISH_BANNED) assert.ok(!text.includes(w), `"${w}" on an English page`);
  }
  assert.ok(pHtml.includes("Who is more…?") && pHtml.includes("17 JANUARY 2027"));
  assert.ok(bHtml.includes("Welcome") && bHtml.includes("Eldest") === false);
  assert.ok(bHtml.includes("Putri Sulung of<br>Mr. Samsi (Anci Bengkel) and Mrs. Rusinah"));
  assert.ok(bHtml.includes("17 JANUARY 2027"));
});

test("names and parents print as text, escaped", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "<b>x</b>", father: "<i>F</i>" }, groom: { short: 'A & "B"', mother: "M&M" } } } });
  for (const html of [render(poster, p).pages[0].html, render(banner, p).pages[0].html]) {
    assert.ok(!html.includes("<b>x</b>") && !html.includes("<i>F</i>"), "raw markup");
    assert.ok(html.includes("&lt;B&gt;X&lt;/B&gt;"), "bride");
    assert.ok(html.includes("A &amp; &quot;B&quot;"), "groom");
  }
  const b = render(banner, p).pages[0].html;
  assert.ok(b.includes("Bapak &lt;i&gt;F&lt;/i&gt;") && b.includes("Ibu M&amp;M"));
});

test("framing: the poster takes the studio bleed, the banner has its own", () => {
  const pg = render(poster, putriYoga()).pages[0];
  assert.equal(frame(pg, { bleed: true }).w, 313);
  assert.equal(poster.bleed, true);
  assert.equal(banner.bleed, "own");
});

test("no date: warnings and no date text", () => {
  const p = putriYoga();
  p.events = p.events.map((e) => ({ ...e, date: "" }));
  for (const piece of [poster, banner]) {
    const out = render(piece, p);
    assert.ok(out.warnings.some((w) => /date/i.test(w)), piece.id);
    assert.ok(!out.pages[0].html.includes("JANUARI"));
  }
});

let dataDir, srv;
before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-pb-"));
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {}, ghostscript: false });
});
after(async () => {
  await srv.close();
  await fs.rm(dataDir, { recursive: true, force: true });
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
    await page.goto(`${baseOf(srv)}/web/project.html`);
    const out = await page.evaluate(async ({ bannerHtml, bannerCss, posterHtml, posterCss }) => {
      const { default: ban } = await import("/themes/sunflower/pieces/welcome-banner.js");
      const { default: pos } = await import("/themes/sunflower/pieces/voting-poster.js");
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
