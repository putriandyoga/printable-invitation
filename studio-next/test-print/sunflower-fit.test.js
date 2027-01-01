// Sunflower's own pages with long names, drawn by the built studio's print view: every piece on
// A4 and F4 where it offers them (else on its own paper), with the standard, long and longer
// couples in both languages, prints no text under 7 pt on paper (a page drawn on a grid and scaled
// to the paper counts at its printed size). And where round 9 fitted the names: the jar labels'
// names stay inside the round label, the voting poster's two column headers stay over their own
// columns, clear of each other, the divider and the boxes, and the wish cards' answer names stay
// clear of the question above them, as do the guest book's "Prompts" cards'.
//   node test-print/run.mjs test-print/sunflower-fit.test.js
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { baseOf, startStudio } from "./helpers.js";
import { createCouple, longFixture, longerFixture, namedFixture, putriFixture } from "./themeFixtures.js";
import { textSizes, MIN_TEXT } from "./textSizes.js";

let srv, browser;
before(async () => {
  srv = await startStudio({ ghostscript: false });
  browser = await chromium.launch();
});
after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.close();
});

const COUPLES = { standard: putriFixture, long: longFixture, longer: longerFixture };
// two couples whose names take four lines on the jar label at a size the fixtures never reach
const LABEL_COUPLES = {
  "short bride": (lang) => namedFixture("Dewi", "Fauzan Wicaksono Humaira Wahyu Ramadhani", lang),
  "many words": (lang) => namedFixture("Siti Muhammad Anastasia Pratama Yoga", "Eko Yoga Anastasia Ramadhani", lang),
  // round 9: one line each at the floor, where rounding down once gave 2.46 mm (under 7 pt)
  "at the floor": (lang) => namedFixture("Bartholomeus Siti Aryasatya Alfarizi", "Dewi Nur Fauzan Wicaksono", lang),
};

async function open(piece, couple, lang, { paper, options = {} } = {}) {
  const id = await createCouple(srv, "sunflower", (COUPLES[couple] || LABEL_COUPLES[couple])(lang), { photo: true, pieces: { [piece]: { inOrder: true, options } } });
  const page = await browser.newPage();
  const q = new URLSearchParams({ bleed: "0", ...(paper ? { paper } : {}) });
  await page.goto(`${baseOf(srv)}/print/${id}/${piece}?${q}`);
  await page.waitForFunction(() => window.__printReady || typeof window.__printError === "string", null, { timeout: 90000 });
  const err = await page.evaluate(() => window.__printError);
  assert.equal(err, undefined, `${piece}: ${err}`);
  return page;
}

// [piece, paper, options]: A4 and F4 where the piece offers them, its other layouts that print text
// at another scale (the wish cards' and invitation's white margin, every guest-book style)
const RUNS = [
  ["invitation-flat", "a4", {}], ["invitation-flat", "f4", {}], ["invitation-flat", "a4", { homeMargin: true }],
  ["invitation-folded", "a4", {}],
  ["keepsake-set", "a4", {}], ["keepsake-set", "f4", {}],
  ["keepsake-props", "a4", {}], ["keepsake-props-gold", "a4", {}],
  ["wish-cards", "a4-landscape", { sheets: 1 }], ["wish-cards", "a4-landscape", { sheets: 1, homeMargin: true }],
  ["date-night", "a4-landscape", { sheets: 1 }],
  ...["new", "signin", "table", "journal", "prompts", "minimalist"].map((style) => ["guest-book", "a4-landscape", { style, pages: 1 }]),
  ["voting-poster", "a4", {}], ["voting-poster", "a3", {}],
  ["welcome-banner", "banner", {}],
];

for (const couple of Object.keys(COUPLES)) {
  test(`every Sunflower piece prints its text at 7 pt or more on paper (${couple} couple)`, { timeout: 600000 }, async () => {
    const problems = [];
    for (const lang of ["id", "en"]) {
      for (const [piece, paper, options] of RUNS) {
        const page = await open(piece, couple, lang, { paper, options });
        for (const t of await textSizes(page)) {
          if (t.size < MIN_TEXT - 0.005) problems.push(`${piece} ${paper} ${JSON.stringify(options)} ${lang} p${t.page}: "${t.text}" ${t.size} mm`);
        }
        await page.close();
      }
    }
    assert.deepEqual([...new Set(problems)].slice(0, 20), []);
  });
}

test("jar labels: the names stay inside the round label, at 7 pt or more, clear of the date", { timeout: 300000 }, async () => {
  for (const couple of ["standard", "long", "longer", ...Object.keys(LABEL_COUPLES)]) {
    for (const lang of ["id", "en"]) {
      const page = await open("date-night", couple, lang, { options: { sheets: 1, sign: false, labels: true } });
      const out = await page.evaluate(() => {
        const svg = document.querySelector("#out .page").shadowRoot
          ? document.querySelector("#out .page").shadowRoot.querySelector("svg.art")
          : document.querySelector("#out .page svg.art");
        // the labels: the gold dotted ring's centre and radius
        const rings = [...svg.querySelectorAll('circle[stroke="#D9A441"]')].map((c) => ({ x: +c.getAttribute("cx"), y: +c.getAttribute("cy"), r: +c.getAttribute("r") }));
        return [...svg.querySelectorAll("text")].filter((t) => t.textContent.trim()).map((t) => {
          const b = t.getBBox();
          const ring = rings.reduce((a, c) => (Math.hypot(c.x - (b.x + b.width / 2), c.y - (b.y + b.height / 2)) < Math.hypot(a.x - (b.x + b.width / 2), a.y - (b.y + b.height / 2)) ? c : a));
          // the box's corners, from the ring's centre (the ink of a line sits inside its box)
          const far = Math.max(...[[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => Math.hypot(x - ring.x, y - ring.y)));
          // below the gold rule: the names, then the date (DM Sans)
          const under = +t.getAttribute("y") - ring.y > 15.5;
          const kind = !under ? "title" : /DM Sans/.test(t.getAttribute("font-family") || "") ? "date" : "names";
          return { text: t.textContent.trim().slice(0, 50), far: Math.round(far * 100) / 100, r: ring.r, ring: `${ring.x},${ring.y}`, y: +t.getAttribute("y"), size: +t.getAttribute("font-size"), kind };
        });
      });
      assert.ok(out.length >= 4, "no label text found");
      for (const t of out) assert.ok(t.far <= t.r, `${couple} ${lang}: "${t.text}" reaches ${t.far} mm from the centre, the ring is ${t.r}`);
      // the page is drawn 1:1 in mm on A4 landscape
      for (const t of out.filter((t) => t.kind === "names")) assert.ok(t.size >= (7 * 25.4) / 72 - 0.005, `${couple} ${lang}: "${t.text}" at ${t.size} mm`);
      // the date's baseline at least 3 mm under the last name line's (its capitals are 2 mm tall)
      for (const ring of new Set(out.map((t) => t.ring))) {
        const date = out.find((t) => t.ring === ring && t.kind === "date");
        const last = Math.max(...out.filter((t) => t.ring === ring && t.kind === "names").map((t) => t.y));
        assert.ok(date && date.y - last >= 3 - 1e-6, `${couple} ${lang}: the date at ${date && date.y} is not clear of the last name line at ${last}`);
      }
      await page.close();
    }
  }
});

test("voting poster: the column headers stay over their own columns", { timeout: 240000 }, async () => {
  for (const couple of ["standard", "long", "longer"]) {
    for (const paper of ["a4", "a3", "a2"]) {
      const page = await open("voting-poster", couple, "id", { paper });
      const heads = await page.evaluate(() => {
        const root = document.querySelector("#out .page").shadowRoot || document.querySelector("#out .page");
        const svg = root.querySelector("svg.art");
        return [...svg.querySelectorAll('text[font-family^="Playfair"]')]
          .map((t) => ({ x: +t.getAttribute("x"), b: t.getBBox() }))
          .filter((t) => t.b.y > 100 && t.b.y < 125)
          .map((t) => ({ col: t.x < 190 ? 0 : 1, x0: t.b.x, x1: t.b.x + t.b.width, y0: t.b.y, y1: t.b.y + t.b.height }));
      });
      assert.ok(heads.some((h) => h.col === 0) && heads.some((h) => h.col === 1), `${couple} ${paper}: headers not found`);
      // columns: 120..194 and 198..272 (the frame is 16 in from the 297 edge); the divider's flower
      // reaches down to 107.4 and the first boxes start at 125
      for (const h of heads) {
        const [lo, hi] = h.col === 0 ? [120, 194] : [198, 272];
        assert.ok(h.x0 >= lo - 0.5 && h.x1 <= hi + 0.5, `${couple} ${paper}: a header runs ${h.x0.toFixed(1)}..${h.x1.toFixed(1)} over its column ${lo}..${hi}`);
        assert.ok(h.y0 >= 107.4 && h.y1 <= 125, `${couple} ${paper}: a header runs ${h.y0.toFixed(1)}..${h.y1.toFixed(1)} past the room above the boxes`);
      }
      await page.close();
    }
  }
});

// the wish cards and the guest book's "Prompts" cards share the answer row ("[] bride [] groom [] both")
const ANSWERS = [
  ["wish-cards", { sheets: 1, sign: false }, ".wc"],
  ["guest-book", { style: "prompts", pages: 1 }, ".pcard"],
];
test("wish cards and guest-book prompts: the answer names never print over the question", { timeout: 360000 }, async () => {
  for (const [piece, options, cardSel] of ANSWERS) {
    for (const couple of ["standard", "long", "longer"]) {
      for (const lang of ["id", "en"]) {
        const page = await open(piece, couple, lang, { options });
        const hits = await page.evaluate((cardSel) => {
          const out = [];
          let cards = 0;
          for (const pg of document.querySelectorAll("#out .page")) {
            const root = pg.shadowRoot || pg;
            for (const card of root.querySelectorAll(cardSel)) {
              const q = card.querySelector(".row.q span");
              if (!q) continue;
              cards += 1;
              const qb = q.getBoundingClientRect();
              for (const em of card.querySelectorAll(".row.chk em")) {
                for (const r of em.getClientRects()) {
                  if (r.top < qb.bottom - 0.5 && r.right > qb.left && r.left < qb.right) out.push(`${em.textContent} over "${q.textContent}"`);
                }
              }
              // the row stays inside the card
              const cb = card.getBoundingClientRect();
              const rb = card.querySelector(".row.chk").getBoundingClientRect();
              if (rb.bottom > cb.bottom || rb.right > cb.right + 1) out.push(`the answer row leaves its card`);
            }
          }
          if (!cards) out.push("no card with a question found");
          return out;
        }, cardSel);
        assert.deepEqual(hits, [], `${piece} ${couple} ${lang}`);
        await page.close();
      }
    }
  }
});

// Round 9: the guest book's New and Minimalist cards at their most rows and columns (3 x 4), with
// the widest gap (narrowed to what the cards leave room for), keep a ruled line to write on under
// "Wishes & Blessings", and every label stays on its row inside the card
test("guest book: New and Minimalist cards at 3 x 4 keep a ruled line, their labels inside the card", { timeout: 300000 }, async () => {
  for (const style of ["new", "minimalist"]) {
    for (const lang of ["id", "en"]) {
      for (const gap of [2, 20]) {
        const page = await open("guest-book", "standard", lang, { paper: "a4-landscape", options: { style, pages: 1, rows: 9, cols: 9, gap } });
        const res = await page.evaluate(() => {
          const out = [];
          let cards = 0;
          for (const pg of document.querySelectorAll("#out .page")) {
            const root = pg.shadowRoot || pg;
            const gb = root.querySelector(".gb-page");
            if (!gb) continue;
            const mm = gb.getBoundingClientRect().width / 297;
            for (const card of root.querySelectorAll(".pcard")) {
              cards += 1;
              const lines = card.querySelector(".lines");
              const h = lines ? lines.getBoundingClientRect().height / mm : 0;
              if (h < 7) out.push(`the ruled lines are ${h.toFixed(2)} mm tall (under one line)`);
              for (const row of card.querySelectorAll(".row")) {
                const span = row.querySelector("span");
                if (span && span.getBoundingClientRect().right > row.getBoundingClientRect().right + 0.5) out.push(`"${span.textContent}" runs past its card`);
              }
            }
          }
          return { out: [...new Set(out)], cards };
        });
        assert.equal(res.cards, 12, `${style} ${lang} gap ${gap}: 3 x 4 cards`);
        assert.deepEqual(res.out, [], `${style} ${lang} gap ${gap}`);
        await page.close();
      }
    }
  }
});
