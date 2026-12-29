// Every core piece of every installed theme, rendered by the built studio's print view in a real
// browser with the Putri fixture and the long-name fixture: no console errors, every <text> inside
// its page's trim and inside its own card ([data-card] with data-w and data-h), no narrower than its box (data-maxw) and at least 7 pt, and the theme's four
// font families (five with the optional fonts.title) really loaded.
//   node test-print/run.mjs test-print/themes.test.js      (THEME=<id> checks one theme)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { baseOf, startStudio } from "./helpers.js";
import { createCouple, longFixture, putriFixture } from "./themeFixtures.js";

const ROLES = ["display", "serif", "sans", "script"];
const OPTIONAL_ROLES = ["title"];
const only = process.env.THEME;

let srv, browser;
before(async () => {
  srv = await startStudio({ ghostscript: false });
  browser = await chromium.launch();
});
after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
});

// Runs in the print view: the problems of the drawn pages.
function inspect({ fonts }) {
  const problems = [];
  const PX_PER_MM = 96 / 25.4;
  let texts = 0;
  [...document.querySelectorAll("#out .page")].forEach((page, i) => {
    const box = page.getBoundingClientRect();
    const tol = 0.3 * PX_PER_MM;
    for (const t of page.querySelectorAll("text")) {
      const r = t.getBoundingClientRect();
      if (!t.textContent.trim() || !r.width || !r.height) continue;
      texts += 1;
      const what = `page ${i + 1} "${t.textContent.slice(0, 50)}"`;
      if (r.left < box.left - tol || r.right > box.right + tol || r.top < box.top - tol || r.bottom > box.bottom + tol) {
        const mm = (v) => (v / PX_PER_MM).toFixed(1);
        problems.push(`${what} is outside the trim (x ${mm(r.left - box.left)}..${mm(r.right - box.left)}, y ${mm(r.top - box.top)}..${mm(r.bottom - box.top)} of ${mm(box.width)} x ${mm(box.height)} mm)`);
      }
      // its own card: on a sheet of several, a text can leave its card and stay on the page
      const card = t.closest("[data-card]");
      const w = Number(card?.dataset.w);
      const h = Number(card?.dataset.h);
      if (!w || !h) problems.push(`${what} is on no card with a size (data-card, data-w, data-h)`);
      else {
        const c = card.getScreenCTM();
        const left = c.e;
        const top = c.f;
        const right = c.a * w + c.e;
        const bottom = c.d * h + c.f;
        if (r.left < left - tol || r.right > right + tol || r.top < top - tol || r.bottom > bottom + tol) {
          const mm = (v) => (v / c.a).toFixed(1);
          problems.push(`${what} is off its card (x ${mm(r.left - left)}..${mm(r.right - left)}, y ${mm(r.top - top)}..${mm(r.bottom - top)} of ${w} x ${h})`);
        }
      }
      const maxw = Number(t.dataset.maxw);
      const width = t.getBBox().width;
      if (maxw && width > maxw + 0.3) problems.push(`${what} is ${width.toFixed(1)} wide in a ${maxw} box`);
      // printed size: the font size through the text's own transforms, in mm
      const m = t.getScreenCTM();
      const size = (parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.c, m.d)) / PX_PER_MM;
      if (size < 2.4) problems.push(`${what} prints at ${size.toFixed(2)} mm, under 7 pt`);
    }
  });
  const faces = [...document.fonts];
  for (const [role, stack] of fonts) {
    const family = stack.split(",")[0].trim().replace(/^["']|["']$/g, "");
    // check() alone is true for a family nobody declared, so the declared faces are checked too
    const own = faces.filter((f) => f.family.replace(/^["']|["']$/g, "") === family);
    if (!own.length) problems.push(`the ${role} font ${family} has no @font-face in the theme's fonts.css`);
    else if (own.some((f) => f.status === "error")) problems.push(`a ${family} font file didn't load`);
    else if (!own.some((f) => f.status === "loaded") || !document.fonts.check(`16px "${family}"`)) problems.push(`the ${role} font ${family} isn't loaded`);
  }
  return { problems, texts, pages: document.querySelectorAll("#out .page").length };
}

async function check(id, piece, fonts, tamper) {
  const page = await browser.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto(`${baseOf(srv)}/print/${id}/${piece.id}?bleed=0`);
    await page.waitForFunction(() => window.__printReady || typeof window.__printError === "string", null, { timeout: 60000 });
    const failure = await page.evaluate(() => window.__printError);
    if (failure) return { problems: [failure, ...errors], texts: 0 };
    if (tamper) await page.evaluate(tamper);
    const out = await page.evaluate(inspect, { fonts });
    if (!out.pages) out.problems.push("no pages");
    return { problems: [...out.problems, ...errors], texts: out.texts };
  } finally {
    await page.close();
  }
}

// The non-default values of a piece's design choices (invitation layouts, guest book styles...).
const variants = (piece) => (piece.options || [])
  .filter((o) => (o.id === "layout" || o.id === "style") && Array.isArray(o.choices))
  .flatMap((o) => o.choices.map((c) => c.id ?? c.value ?? c).filter((v) => v !== o.default).map((v) => ({ [o.id]: v })));

test("every theme's core pieces print cleanly", { timeout: 1200000 }, async (t) => {
  const themes = (await (await fetch(baseOf(srv) + "/api/themes")).json()).filter((th) => !only || th.id === only);
  assert.ok(themes.length, only ? `no theme ${only}` : "no themes");
  for (const theme of themes) {
    await t.test(theme.id, async () => {
      const pieces = theme.pieces.filter((p) => p.core && p.kind !== "extra");
      assert.ok(pieces.length, "no core pieces");
      const fonts = [...ROLES, ...OPTIONAL_ROLES.filter((r) => theme.tokens.fonts[r])].map((r) => [r, theme.tokens.fonts[r]]);
      const darkest = theme.stocks[theme.stocks.length - 1].id;
      const all = (options) => Object.fromEntries(pieces.map((p) => [p.id, { inOrder: true, options: options(p) }]));
      // Putri with a pre-wedding photo on the default stock; the long names without a photo on the
      // last stock; then each other layout or style, long names, with a photo.
      const runs = [
        { name: "putri", fixture: putriFixture("id"), photo: true, pieces: all(() => ({})), list: pieces },
        { name: "long names", fixture: longFixture("id"), photo: false, pieces: all(() => ({ stock: darkest, guestLabel: true })), list: pieces },
      ];
      const most = Math.max(0, ...pieces.map((p) => variants(p).length));
      for (let i = 0; i < most; i++) {
        const list = pieces.filter((p) => variants(p)[i]);
        runs.push({ name: `long names, en, variant ${i + 1}`, fixture: longFixture("en"), photo: true, pieces: all((p) => variants(p)[i] || {}), list });
      }
      const problems = [];
      let texts = 0;
      for (const run of runs) {
        const id = await createCouple(srv, theme.id, run.fixture, { photo: run.photo, pieces: run.pieces });
        const queue = [...run.list];
        await Promise.all(Array.from({ length: 4 }, async () => {
          for (let p = queue.shift(); p; p = queue.shift()) {
            const out = await check(id, p, fonts);
            texts += out.texts;
            problems.push(...out.problems.map((m) => `${run.name} / ${p.id} ${JSON.stringify(run.pieces[p.id].options)}: ${m}`));
          }
        }));
      }
      assert.ok(texts > 0, "no text was drawn");
      assert.deepEqual(problems, []);
    });
  }
});

// The check itself: on a sheet of twelve tags, a text below one tag is still on the page.
test("a text that leaves its card on a multi-up sheet is reported", { timeout: 120000 }, async () => {
  const theme = (await (await fetch(baseOf(srv) + "/api/themes")).json()).find((th) => th.id === "sunflower");
  const piece = theme.pieces.find((p) => p.id === "favor-tags");
  const id = await createCouple(srv, theme.id, putriFixture("id"));
  const fonts = ROLES.map((r) => [r, theme.tokens.fonts[r]]);
  const { problems } = await check(id, piece, fonts, () => {
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    for (const [k, v] of Object.entries({ x: 10, y: 92, "font-size": 4 })) t.setAttribute(k, v);
    t.textContent = "SPILL";
    document.querySelector('#out [data-card="0"]').appendChild(t);
  });
  assert.equal(problems.length, 1, problems.join("\n"));
  assert.match(problems[0], /"SPILL" is off its card/);
});
