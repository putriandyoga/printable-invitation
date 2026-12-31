// Text over text: every piece of every theme, drawn by the built studio's print view, with the
// default options and with each option that changes the look (layouts, styles, nickname styles,
// back covers, the home-printer margin, no photo), for Putri & Yoga, the long names and the longer
// bride's name, in Indonesian and in English. Two texts whose ink boxes (inkBoxes.js) overlap by
// more than 0.3 mm both ways fail, unless ALLOWED says the overlap is meant.
//   node test-print/run.mjs test-print/overlap.test.js      (THEME=<id> checks one theme)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { baseOf, startStudio } from "./helpers.js";
import { createCouple, longFixture, longerFixture, putriFixture } from "./themeFixtures.js";
import { textOverlaps } from "./inkBoxes.js";

const only = process.env.THEME;

// Overlaps that are the design, not a fault. Each: where (theme and piece, "*" for any), the two
// texts (a and b, either order), and why. Keep it short: a new entry needs a reason a reviewer
// would accept on sight of the page.
const INITIAL = /^(\S{1,2}|&)$/u; // an initial, a pair of initials or the "&"
const CAPS = /^[A-Z][A-Z .'-]+$/; // a line of a name in capitals
const ALLOWED = [
  // an embossed or shadowed text: the same text printed twice, a fraction of a mm apart
  { theme: "*", piece: "*", same: true, why: "a shadow or emboss copy of the same text" },
  // the couple's monogram: big initials set into each other, the "&" between or over them
  { theme: "*", piece: "*", a: INITIAL, b: INITIAL, why: "a monogram's interlocked initials" },
  // Cinzel Decorative's swash capitals: the tails of A, R, K and the tall W, K swashes reach into
  // the gap between two lines of one wrapped name (the leading of c99907b, which the sizes keep:
  // decisions.md). Up to 0.15 em of letter boxes; where a tail meets a swash (the longer bride's
  // "...BELLA" over "KUSUMAWARDHANI") it is in the backlog.
  { theme: "arabesque", piece: "*", a: CAPS, b: CAPS, upTo: 0.15, why: "swash capitals between wrapped name lines" },
];
const allowed = (theme, piece, o) =>
  ALLOWED.some((r) =>
    (r.theme === "*" || r.theme === theme) && (r.piece === "*" || r.piece === piece) &&
    (!r.upTo || o.em <= r.upTo) &&
    (r.same ? o.a === o.b && o.near : (r.a.test(o.a) && r.b.test(o.b)) || (r.a.test(o.b) && r.b.test(o.a))));

let srv, browser;
before(async () => {
  srv = await startStudio({ ghostscript: false });
  browser = await chromium.launch();
});
after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
});

// Fewer copies of pages that repeat (the guest book's inside pages, the wish-card sheets): what
// changes from one to the next is a question, not the layout.
const FEWER = { pages: 2, sheets: 2 };
const fewer = (piece) => Object.fromEntries((piece.options || []).filter((o) => o.key in FEWER).map((o) => [o.key, FEWER[o.key]]));

// The options of a piece that change how it looks, each as one variant: every other choice of a
// layout, style, nickname style or back cover, the home-printer margin on, and no photo.
const LOOKS = ["layout", "style", "nicknameStyle", "backCover"];
const variants = (piece) =>
  (piece.options || []).flatMap((o) => {
    if (LOOKS.includes(o.key) && Array.isArray(o.choices))
      return o.choices.map((c) => c.value ?? c.id ?? c).filter((v) => v !== o.default).map((v) => ({ [o.key]: v }));
    if (o.key === "homeMargin") return [{ homeMargin: true }];
    if (o.key === "photo" && Array.isArray(o.choices) && o.default !== "none") return [{ photo: "none" }];
    return [];
  });

async function scan(id, piece) {
  const page = await browser.newPage();
  try {
    await page.goto(`${baseOf(srv)}/print/${id}/${piece}?bleed=0`);
    await page.waitForFunction(() => window.__printReady || typeof window.__printError === "string", null, { timeout: 90000 });
    const failure = await page.evaluate(() => window.__printError);
    if (failure) return [{ error: failure }];
    return await textOverlaps(page);
  } finally {
    await page.close();
  }
}

test("no text prints over another text", { timeout: 3600000 }, async (t) => {
  const themes = (await (await fetch(baseOf(srv) + "/api/themes")).json()).filter((th) => !only || th.id === only);
  assert.ok(themes.length, only ? `no theme ${only}` : "no themes");
  const couples = [];
  for (const lang of ["id", "en"]) {
    couples.push([`putri ${lang}`, putriFixture(lang)], [`long ${lang}`, longFixture(lang)], [`longer ${lang}`, longerFixture(lang)]);
  }
  for (const theme of themes) {
    await t.test(theme.id, async () => {
      const pieces = theme.pieces;
      const most = Math.max(0, ...pieces.map((p) => variants(p).length));
      const problems = [];
      for (const [name, fixture] of couples) {
        // the default options, then the i-th look of each piece that has one
        for (let i = -1; i < most; i++) {
          const list = i < 0 ? pieces : pieces.filter((p) => variants(p)[i]);
          if (!list.length) continue;
          const opts = (p) => ({ ...fewer(p), ...(i < 0 ? {} : variants(p)[i]) });
          const id = await createCouple(srv, theme.id, fixture, {
            photo: true,
            pieces: Object.fromEntries(list.map((p) => [p.id, { inOrder: true, options: opts(p) }])),
          });
          const queue = [...list];
          await Promise.all(Array.from({ length: 4 }, async () => {
            for (let p = queue.shift(); p; p = queue.shift()) {
              const where = `${name} / ${p.id} ${JSON.stringify(i < 0 ? {} : variants(p)[i])}`;
              for (const o of await scan(id, p.id)) {
                if (o.error) problems.push(`${where}: ${o.error}`);
                else if (!allowed(theme.id, p.id, o)) problems.push(`${where}: page ${o.page} "${o.a}" over "${o.b}" (${o.x} x ${o.y} mm)`);
              }
            }
          }));
        }
      }
      assert.deepEqual([...new Set(problems)], []);
    });
  }
});

// The check itself: a title printed again 1.5 units lower is reported; its shadow copy, 0.3 units
// off, is not.
test("a text over another is reported, a shadow copy is not", { timeout: 120000 }, async () => {
  const id = await createCouple(srv, "kawung", putriFixture("id"), { pieces: { menu: { inOrder: true, options: {} } } });
  const page = await browser.newPage();
  try {
    await page.goto(`${baseOf(srv)}/print/${id}/menu?bleed=0`);
    await page.waitForFunction(() => window.__printReady || typeof window.__printError === "string", null, { timeout: 90000 });
    assert.deepEqual((await textOverlaps(page)).filter((o) => !allowed("kawung", "menu", o)), []);
    await page.evaluate(() => {
      // the largest line of a few letters (a title)
      const size = (e) => e.getBoundingClientRect().height;
      const t = [...document.querySelectorAll("#out .page text")].filter((e) => e.textContent.trim().length > 4).sort((a, b) => size(b) - size(a))[0];
      const copy = (dy, text) => {
        const c = t.cloneNode(true);
        c.setAttribute("transform", `translate(0 ${dy})`);
        if (text) c.textContent = text;
        t.parentNode.appendChild(c);
      };
      copy(0.3);
      copy(1.5, t.textContent.trim().toUpperCase() + " X");
    });
    const found = (await textOverlaps(page)).filter((o) => !allowed("kawung", "menu", o));
    // the lower copy is reported over the title (and over its shadow); the shadow copy alone is not
    assert.ok(found.length > 0, "the copy 1.5 units lower was not reported");
    assert.ok(found.every((o) => [o.a, o.b].some((s) => s.endsWith(" X"))), JSON.stringify(found));
  } finally {
    await page.close();
  }
});
