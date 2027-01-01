// Pure ES module: usable from Node and the browser.
// Guest book: a front cover, N inside pages, a back cover, A4 landscape, single sided (bound in a
// book). Ported from guest-book-new.html, -minimalist.html and -journal.html (prompts, signin and
// table are added to the same engine). Each page is HTML: SVG art with the writing area as HTML laid
// over it, as in the sources. All css is scoped under .gb-page (the page shares a shadow root with
// the frame's crop-mark wrapper); the inside style adds a class (gb-new, gb-minimalist, ...).
import { fill, textVars, escHtml } from "../../../engine/text.js";
import { firstDate } from "../../../engine/events.js";
import { SYMBOLS, corners, frame, divider, names, seal } from "../flora.js";
import { shuffle, seedOf } from "./wish-cards.js";
import { fitCheckRows } from "../checkRows.js";
import inside, { HEADERS, perPage, css as insideCss } from "./guest-book/inside.js";

const W = 297;
const H = 210;
const CX = 148.5;
const STYLES = Object.keys(inside);
const STYLE_LABELS = { new: "New", minimalist: "Minimalist", journal: "Journal", prompts: "Prompts", signin: "Sign-in", table: "Table" };
const DEFAULT_PAGES = { new: 10, minimalist: 10, journal: 10, prompts: 15, signin: 10, table: 10 };
const DEFAULT_ROWS = { new: 3, minimalist: 3, journal: 3, prompts: 2, signin: 3, table: 3 };
// The card styles' grid: the most rows and columns whose cards still hold their rows (the
// smallest card: MIN_CARD mm, inside the 265 x 158 mm grid at a gap of 2 mm or more). A larger
// gap than the cards leave room for is narrowed (with a warning). New and Minimalist cards keep
// at least one ruled writing line under "Wishes & Blessings" (4 rows of 7 mm, the card's padding
// and one 7 mm line: 42 and 41 mm), and that line room beside it (58 mm across).
const GRID_W = 265;
const GRID_H = 158;
const MIN_CARD = { new: [58, 42], minimalist: [58, 41], prompts: [80, 76] }; // [width, height]
const MAX_ROWS = { new: 3, minimalist: 3, prompts: 2 };
const MAX_COLS = { new: 4, minimalist: 4, prompts: 3 };
const SIGNIN_STYLES = ["signin", "table"]; // the covers say "Please sign in..." and show "Book N"

const OPTIONS = [
  { key: "style", label: "Style", type: "choice", default: "new", choices: STYLES.map((value) => ({ value, label: STYLE_LABELS[value] || value })) },
  { key: "pages", label: "Inside pages", type: "number", default: 10, min: 1, max: 60, defaultBy: { option: "style", values: DEFAULT_PAGES } },
  { key: "cols", label: "Columns (card styles only)", type: "number", default: 3, min: 1, max: 4, maxBy: { option: "style", values: MAX_COLS } },
  { key: "rows", label: "Rows (card styles only)", type: "number", default: 3, min: 1, max: 3, defaultBy: { option: "style", values: DEFAULT_ROWS }, maxBy: { option: "style", values: MAX_ROWS } },
  { key: "gap", label: "Gap between cards in mm (card styles only)", type: "number", default: 4, min: 2, max: 20 },
  { key: "book", label: "Book number on the cover (sign-in and table styles, 0 hides it)", type: "number", default: 1, min: 0, max: 9 },
];

const clamp = (v, lo, hi, d) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};

export function optionsWithDefaults(given) {
  const o = given || {};
  const style = STYLES.includes(o.style) ? o.style : "new";
  const maxCols = MAX_COLS[style] || 4;
  const maxRows = MAX_ROWS[style] || 3;
  const out = {
    style,
    pages: clamp("pages" in o ? o.pages : DEFAULT_PAGES[style], 1, 60, DEFAULT_PAGES[style]),
    cols: clamp("cols" in o ? o.cols : 3, 1, maxCols, Math.min(3, maxCols)),
    rows: clamp("rows" in o ? o.rows : DEFAULT_ROWS[style], 1, maxRows, DEFAULT_ROWS[style]),
    gap: clamp("gap" in o ? o.gap : 4, 2, 20, 4),
    book: clamp("book" in o ? o.book : 1, 0, 9, 1),
  };
  // the gap the smallest cards leave room for, across and down
  const min = MIN_CARD[style];
  if (min) {
    const room = (total, n, size) => (n > 1 ? Math.floor((total - n * size) / (n - 1)) : Infinity);
    const gap = Math.max(2, Math.min(out.gap, room(GRID_W, out.cols, min[0]), room(GRID_H, out.rows, min[1])));
    if (gap < out.gap) out.narrowed = gap;
    out.gap = Math.min(out.gap, gap);
  }
  return out;
}

export const css = `
.gb-page { --honey: #d9a441; --sage: #a8b58a; --olive: #68794d; --brown: #76543a;
  --f-serif: "Cormorant Garamond", Georgia, serif; --f-ui: "DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  position: relative; width: 297mm; height: 210mm; overflow: hidden; background: #fff;
  font-family: var(--f-ui); color: var(--brown); line-height: 1.5; font-style: normal; font-weight: 400; text-align: left; }
.gb-page, .gb-page *, .gb-page *::before, .gb-page *::after { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.gb-page p { margin: 0; }
.gb-page .art { position: absolute; left: 0; top: 0; width: 297mm; height: 210mm; display: block; z-index: 1; }
${insideCss}`;

const svgWrap = (inner) =>
  `<svg class="art" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
const page = (cls, inner) =>
  `<div class="gb-page ${cls}"><svg width="0" height="0" style="position:absolute" aria-hidden="true">${SYMBOLS}</svg>${inner}</div>`;
const serif = (x, y, size, text, extra = "") =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-style="italic" font-weight="600" font-size="${size}"${extra} fill="#76543A">${escHtml(text)}</text>`;

function front(t, v, opt) {
  let s = frame(W, H, 16) + corners(W, H, 56);
  s += `<text x="${CX}" y="86" text-anchor="middle" font-family="Dancing Script,cursive" font-weight="700" font-size="30" fill="#68794D">${escHtml(t.title)}</text>`;
  s += serif(CX, 98, 6.6, opt.style === "signin" ? t.taglineSignin : t.tagline, ' letter-spacing=".5"');
  s += divider(CX, 108, 40);
  s += names(CX, 132, 19, v.BRIDE, v.GROOM, { amp: 22, ls: 1, maxW: W - 52 });
  // the sources print their English cover date whatever the language
  if (v.DATE_EN)
    s += `<text x="${CX + 0.8}" y="147" text-anchor="middle" font-family="DM Sans,sans-serif" font-weight="700" font-size="5" letter-spacing="1.6" fill="#76543A">${escHtml(v.DATE_EN)}</text>`;
  if (SIGNIN_STYLES.includes(opt.style) && opt.book > 0)
    s += serif(CX, 163, 6.6, `Book ${opt.book}`, ' style="font-variant-numeric:lining-nums"');
  return svgWrap(s);
}

// "wide": names y 20, rule 58 mm each side at y 25.2 (new). "tight": names y 18.6, rule 46 mm at y 23.6 (the others).
const HEAD = { wide: { ny: 20, ry: 25.2, half: 58, dot: 61.5, ty: 26.4 }, tight: { ny: 18.6, ry: 23.6, half: 46, dot: 49.5, ty: 24.8 } };
function insideArt(t, v, kind) {
  const h = HEAD[kind];
  let s = frame(W, H) + corners(W, H, 22, "tl tr bl br", 17);
  s += names(CX, h.ny, 6.4, v.BRIDE, v.GROOM, { amp: 7.4, ls: 0.6, maxW: W - 56 });
  s += `<path d="M${CX - h.half} ${h.ry}H${CX - 26}M${CX + 26} ${h.ry}H${CX + h.half}" stroke="#D9A441" stroke-width=".3" stroke-linecap="round" opacity=".85"/>` +
    `<circle cx="${CX - h.dot}" cy="${h.ry}" r=".6" fill="#A8B58A"/><circle cx="${CX + h.dot}" cy="${h.ry}" r=".6" fill="#A8B58A"/>`;
  if (v.DATE)
    s += `<text x="${CX + 0.45}" y="${h.ty}" text-anchor="middle" font-family="DM Sans,sans-serif" font-weight="700" font-size="3.2" letter-spacing=".9" fill="#76543A">${escHtml(v.DATE)}</text>`;
  s += serif(CX, 195.4, 5.2, t.insideThanks);
  return svgWrap(s);
}

function back(t, v, initials) {
  const cy = 80;
  let s = frame(W, H, 14) + corners(W, H, 44);
  s += seal(CX, cy, 38, initials);
  if (v.dots)
    s += `<text x="${CX + 0.6}" y="${cy + 18}" text-anchor="middle" font-family="DM Sans,sans-serif" font-weight="600" font-size="3.7" letter-spacing="1.2" fill="#68794D">${escHtml(v.dots)}</text>`;
  s += serif(CX, 141, 9, t.thanks);
  s += divider(CX, 152, 40);
  s += names(CX, 168, 6.4, v.BRIDE, v.GROOM, { amp: 7.6, ls: 0.6, maxW: W - 96 });
  return svgWrap(s);
}

function render(ctx) {
  const opt = optionsWithDefaults(ctx.options);
  const texts = ctx.texts || {};
  const v = textVars(ctx.project, ctx.lang);
  const warnings = [];
  if (!firstDate(ctx.project.events)) warnings.push("No event date yet: the guest book prints without a date");
  if (opt.narrowed != null) warnings.push(`The gap between the cards is ${opt.narrowed} mm, the most ${opt.cols} x ${opt.rows} cards leave room for: set a smaller gap in Pieces`);

  const t = {};
  for (const k of ["title", "tagline", "taglineSignin", "tipsLabel", "thanks", "insideThanks", "cardTitle", "fromLabel", "originLabel", "journalHint"])
    t[k] = fill(texts["guestBook." + k], v);
  const list = (k) => (Array.isArray(texts[k]) ? texts[k] : []).map((x) => fill(x, v));
  const lists = {
    questions: shuffle(list("guestBook.questions"), seedOf(firstDate(ctx.project.events))),
    tableHeads: list("guestBook.tableHeads"),
    who: list("guestBook.who"),
  };
  const couple = (ctx.project && ctx.project.couple) || {};
  const ini = (p) => String((p && p.short) || "").trim().charAt(0).toLocaleUpperCase("id");
  const initials = [ini(couple.bride), ini(couple.groom)];

  const cls = "gb-" + opt.style;
  const pages = [{ w: W, h: H, html: page(cls, front(t, v, opt)), label: "Front cover" }];
  for (let p = 0; p < opt.pages; p++) {
    const body = inside[opt.style]({ t, v, opt, page: p, lists });
    pages.push({ w: W, h: H, html: page(cls, insideArt(t, v, HEADERS[opt.style]) + body), label: `Inside page ${p + 1} of ${opt.pages}` });
  }
  pages.push({ w: W, h: H, html: page(cls, back(t, v, initials)), label: "Back cover" });
  return { pages, warnings, guests: opt.pages * perPage(opt.style, opt) };
}

export default {
  id: "guest-book",
  kind: "guest-book",
  name: "Guest book",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: [{ id: "a4-landscape", w: W, h: H }],
  bleed: false,
  noBleed: "bound from whole pages, not cut",
  stocks: ["ivory"],
  options: OPTIONS,
  textKeys: [
    "guestBook.title", "guestBook.tagline", "guestBook.thanks", "guestBook.insideThanks",
    "guestBook.cardTitle", "guestBook.fromLabel", "guestBook.originLabel",
    "guestBook.journalHint", "guestBook.tableHeads", "guestBook.questions",
    "guestBook.taglineSignin", "guestBook.tipsLabel", "guestBook.who",
  ],
  css,
  render,
  // the "Prompts" cards' tick row: as on the wish cards, but the card has no room under its rows,
  // so a wrapped row takes its height from the blank writing lines
  fit: (root) => fitCheckRows(root, { keep: true }),
};
