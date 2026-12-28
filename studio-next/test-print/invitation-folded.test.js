// Ported from studio/test/invitation-folded.test.js: the cases that need a browser, an export or the
// reference PDFs, with their assertions and limits unchanged. The engine-only cases are in
// src/themes/sunflower/pieces/invitation-folded.test.js.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { chromium } from "playwright";
import { resolveTexts } from "../src/engine/project.js";
import { theme } from "./sunflower.js";
import { startStudio, images } from "./helpers.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";
import { startStatic } from "./static.js";

const MAP = path.join(images, "putri-yoga-map-v1.png");
const QR = path.join(images, "location.png");
const piece = theme && theme.pieces.find((p) => p.id === "invitation-folded");

function render(project, options = {}) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  return piece.render({ project, texts, options, paper: piece.papers[0], lang: project.lang, theme, assetUrl: (f) => `/photos/${f}` });
}
// The page's own data (inventory 2.3): no nickname, the map and the QR on the venue.
const full = () => putriYoga({ nickname: "", islamic: true, bismillah: true, map: "putri-yoga-map-v1.png", qr: "location.png" });

let srv, stat;
before(async () => {
  srv = await startStudio();
  stat = await startStatic();
});
after(async () => {
  if (stat) await stat.close();
  if (srv) await srv.close();
});

// Renders pages in a shadow root with the theme fonts, measures before(root), runs fit, measures after(root).
async function inBrowser(pages, measure) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${stat.url}/`);
    return await page.evaluate(async ({ pages, measure }) => {
      const { default: inv } = await import("/src/themes/sunflower/pieces/invitation-folded.js");
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/themes/sunflower/fonts.css";
      document.head.appendChild(link);
      await new Promise((r) => (link.onload = r));
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
      const m = new Function("root", "phase", measure);
      return pages.map((html) => {
        const d = document.createElement("div");
        document.body.appendChild(d);
        const root = d.attachShadow({ mode: "open" });
        root.innerHTML = `<style>${inv.css}</style>${html}`;
        const before = m(root, "before");
        inv.fit(root);
        return { before, after: m(root, "after") };
      });
    }, { pages, measure });
  } finally {
    await browser.close();
  }
}

test("long names and a long venue: before fit the fitted text spills; after fit nothing does (browser)", { timeout: 120000 }, async () => {
  const p = putriYoga({ islamic: true, bismillah: true, map: "putri-yoga-map-v1.png", qr: "location.png",
    project: {
      couple: {
        bride: { short: "Anastasia", full: "Putri Nabella Anggraini Kusumawardhani Saputri Rahmawati Ningsih", title: "S.Kom., M.Kom.", father: "Samsi Abdurrahman Hidayatullah Wicaksono (Anci Bengkel)", mother: "Rusinah Binti Haji Abdul Karim Sulaiman" },
        groom: { short: "Bartholomew", full: "Muhammad Yoga Adha Pratama Wijaya Kusuma Atmaja Hadiningrat", title: "S.Kom., M.T.", father: "Priyo Gunawan Sasmita Wijaya Kusuma Atmaja", mother: "Nani Elliawati Binti Haji Abdul Rahman Hakim" },
      },
      families: [
        "Bapak Syahran Abdurrahman dan Ibu Fatimah Azzahra", "Bapak H. Juni Mada (Alm) dan Hj. Juminah (Alm)", "Bapak Arsyad Kurniawan dan Ibu Noor Halidah",
        "Bapak Samsudin dan Istri", "Bapak Haji Muhammad Ridwan dan Ibu Hajjah Siti Aminah", "Keluarga Besar Bani Abdullah Kediaman Gambut",
        "Bapak Rahmat Hidayat dan Ibu Nurul Hikmah", "Bapak Ahmad Fauzi dan Ibu Siti Rahmah", "Keluarga Besar Haji Sulaiman Banjarmasin",
      ],
    } });
  p.events = p.events.map((e) => ({ ...e, start: e.type === "akad" ? "07.00" : "08.00", end: e.type === "akad" ? "07.45" : "13.30", venue: "Gedung Serbaguna Kediaman Keluarga Besar Mempelai Wanita Gambut Kalimantan Selatan" }));
  const pages = render(p).pages.map((pg) => pg.html);
  const measure = `
    const MM = 96 / 25.4;
    const fit = [...root.querySelectorAll("[data-fit]")].map((el) => ({
      cls: el.className, text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth || el.parentElement.clientWidth,
      size: parseFloat(el.style.fontSize), max: parseFloat(el.dataset.max), min: parseFloat(el.dataset.min), wrap: el.classList.contains("wrap"),
      inColumn: (() => { const r = el.getBoundingClientRect(); const c = el.parentElement.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; })(),
    }));
    const list = root.querySelector(".panel.back .tm-list");
    const famBottom = list ? (list.offsetTop + list.offsetHeight) / MM : null;
    const panels = [...root.querySelectorAll(".panel .content")].map((c) => {
      const box = c.closest(".panel").getBoundingClientRect();
      const bad = [...c.querySelectorAll("p, span, li")].filter((e) => { const r = e.getBoundingClientRect(); return r.height && !(r.top >= box.top - 1 && r.bottom <= box.bottom + 1); }).map((e) => e.className + ":" + e.textContent.slice(0, 30) + ":" + ((e.getBoundingClientRect().bottom - box.top) / MM).toFixed(1)); return bad;
    });
    // fitAnnouncement's own test: the groups plus 2 mm gaps within the .content box's padding
    const ann = root.querySelector(".panel.ann");
    const annOver = ann && (() => {
      const c = ann.querySelector(".content"), cs = getComputedStyle(c), kids = [...c.children];
      return kids.reduce((a, k) => a + k.getBoundingClientRect().height, 0) + (kids.length - 1) * 2 * MM >
        c.getBoundingClientRect().height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + 0.5;
    })();
    return { fit, famBottom, cols: !!(list && list.classList.contains("cols")), panels, annOver, k: ann && ann.style.getPropertyValue("--k") };`;
  const [outside, inside] = await inBrowser(pages, measure);
  // before fit: the times sit at 7 mm, wider than their columns; the families run past 172 mm
  assert.ok(inside.before.fit.some((f) => f.cls.includes("tm") && f.sw > f.cw + 1), "the long times spill before fit");
  assert.ok(outside.before.famBottom > 172, `the family list runs to ${outside.before.famBottom} mm before fit`);
  assert.equal(inside.before.annOver, true, "the long names overflow the announcement before fit");
  assert.ok(inside.before.panels.flat().length > 0, "lines run off the announcement panel before fit");
  // after fit
  assert.ok(outside.after.famBottom <= 172 + 0.5 || outside.after.cols, "the family list shrinks or falls back to two columns");
  assert.ok(outside.after.cols, "nine long families need two columns");
  for (const side of [outside, inside]) {
    assert.ok(side.after.fit.length >= 1);
    for (const f of side.after.fit) {
      assert.ok(f.size <= f.max && f.size >= f.min - 0.31, `${f.text}: ${f.size} mm outside ${f.min}..${f.max}`);
      if (f.wrap) {
        assert.ok(f.inColumn, `${f.text} wraps inside its column`);
        continue;
      }
      assert.ok(f.sw <= f.cw + 1, `${f.text}: ${f.sw} > ${f.cw}`);
    }
    assert.deepEqual(side.after.panels.flat(), [], "every line stays inside its panel");
  }
  assert.equal(inside.after.annOver, false, "after fit the announcement fits its panel");
  assert.ok(parseFloat(inside.after.k) < 1 && parseFloat(inside.after.k) >= 0.7, `--k ${inside.after.k} shrinks the announcement, not below 0.7`);
  const tms = inside.after.fit.filter((f) => f.cls.includes("tm"));
  assert.equal(tms.length, 2);
  assert.ok(tms[0].size < 7 && tms[0].size === tms[1].size, "the times shrink to one shared size");
});

test("the quote shrinks to its card (browser)", { timeout: 120000 }, async () => {
  const long = "Every love story is beautiful, but ours is my favorite, today, tomorrow and every single day after that, forever and always.";
  const [outside] = render(full(), { backCover: "quote", quote: long }).pages.map((pg) => pg.html);
  const [r] = await inBrowser([outside], `
    const q = root.querySelector(".qtext");
    return { size: parseFloat(getComputedStyle(q).fontSize) * 25.4 / 96, over: q.scrollHeight > q.clientHeight + 1 };`);
  assert.equal(r.before.over, true, "the long quote overflows at 9 mm");
  assert.equal(r.after.over, false);
  assert.ok(r.after.size < 9 && r.after.size >= 4 - 0.01, `quote at ${r.after.size} mm`);
});

test("parity: outside and inside match invitation-v1.html", { timeout: 240000, skip: parityReady }, async () => {
  const id = await createProject(srv, full(), { assets: [["putri-yoga-map-v1.png", MAP], ["location.png", QR]] });
  const studio = await studioPdf(srv, id, { pieceId: "invitation-folded", paper: "a4" });
  const reference = await referencePdf("invitation-v1.html");
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference);
  console.log(`invitation-folded parity: worst ${(cmp.worst * 100).toFixed(3)}% (${cmp.diffs.map((d) => (d * 100).toFixed(3)).join(", ")}) over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [2, 2]);
  assert.ok(cmp.ink.every((i) => i > 0.02), "a side looks blank");
  assert.ok(cmp.worst <= 0.015, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});
