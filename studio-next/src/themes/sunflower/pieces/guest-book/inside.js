// Pure ES module: usable from Node and the browser.
// The guest book's inside pages, one function per style: inside.<style>(g) -> html for the writing area
// (the header, frame and thanks line are the engine's). g = { t, v, opt, page, lists } where t holds the filled,
// unescaped texts, v the text variables, opt the resolved options and lists the filled lists
// (questions, already shuffled; tableHeads). Escape at the point of use. Each style also has a css block (scoped by the style's
// class on the page root) and a header kind: "wide" (new) or "tight" (the others), as in the sources.
// Ported from the six guest-book-*.html pages.
import { escHtml } from "../../../../engine/text.js";
import { checkRowCss } from "../../checkRows.js";

// the card grid: --cols, --rows and --gap are set inline, the cards share the 265 x 158 mm area
function gridVars(opt) {
  return `--cols:${opt.cols};--rows:${opt.rows};--gap:${opt.gap}mm;--u:1.000`;
}

const labelRow = (label) => `<div class="row"><span>${escHtml(label)}:</span><i></i></div>`;

// the rows every card style shares: from, address, a blank line, "wishes & blessings" and the ruled lines
function cardRows(t) {
  return (
    labelRow(t.fromLabel) +
    labelRow(t.originLabel) +
    '<div class="row"><i></i></div>' +
    `<div class="row msg"><span>${escHtml(t.cardTitle)}:</span><i></i></div>` +
    '<div class="lines"></div>'
  );
}

const grid = (g, one) =>
  `<div class="cards" style="${gridVars(g.opt)}">${one.repeat(g.opt.cols * g.opt.rows)}</div>`;

const SIGNIN_ROWS = 15;
const TABLE_ROWS = 20;
const tableHtml = (heads, start, rows, attr) => {
  let h = (heads || []).map((x, i) => `<div class="th${i ? "" : " c1"}">${escHtml(x)}</div>`).join("");
  for (let r = 0; r < rows; r++) h += `<div class="no c1">${start + r + 1}</div><div></div><div></div><div></div>`;
  return `<div class="tbl"${attr}>${h}</div>`;
};

const inside = {
  // striped-border postcards
  new: (g) => grid(g, `<div class="pcard"><div class="pc-in">${cardRows(g.t)}</div></div>`),
  // plain white cards with a dashed outline and a sunflower pinned on the corner
  minimalist: (g) =>
    grid(
      g,
      '<div class="pcard"><svg class="dash" aria-hidden="true"><rect x="0" y="0" width="100%" height="100%" rx="2.5mm" ry="2.5mm"/></svg>' +
        '<span class="pin"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#sf" width="100" height="100"/></svg></span>' +
        `<div class="pc-in">${cardRows(g.t)}</div></div>`,
    ),
  // a ruled notebook: two columns, guests write one after another
  journal: (g) => {
    const col =
      `<div class="jcol"><p class="jhint"><b>${escHtml(g.t.cardTitle)}</b> · ${escHtml(g.t.journalHint)}</p><div class="jlines"></div></div>`;
    return `<div class="jr">${col}${col}</div>`;
  },
  // minimalist cards plus a question and a "who" tick row; 6 cards, questions in shuffled order
  prompts: (g) => {
    const n = g.opt.cols * g.opt.rows;
    const qs = g.lists.questions;
    const line = (label, cls) =>
      `<div class="row${cls ? " " + cls : ""}">${label ? `<span>${escHtml(label)}</span>` : ""}<i></i></div>`;
    const who = (g.lists.who || []).map((w) => `<b></b><em>${escHtml(w)}</em>`).join("");
    let h = "";
    for (let i = 0; i < n; i++) {
      const q = qs.length ? qs[(g.page * n + i) % qs.length] : "";
      h +=
        '<div class="pcard"><svg class="dash" aria-hidden="true"><rect x="0" y="0" width="100%" height="100%" rx="2.5mm" ry="2.5mm"/></svg>' +
        '<span class="pin"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#sf" width="100" height="100"/></svg></span>' +
        '<div class="pc-in">' +
        line(g.t.fromLabel + ":") + line(g.t.originLabel + ":") + line(g.t.cardTitle + ":", "msg") +
        line("", "msg") + line("", "msg") + line("", "msg") + line(g.t.tipsLabel + ":", "msg") + line("", "msg") +
        (q ? `<div class="row q"><span>${escHtml(q)}</span></div>` : "") +
        `<div class="row chk">${who}</div></div></div>`;
    }
    return `<div class="cards" style="${gridVars(g.opt)}">${h}</div>`;
  },
  // two tables of 15 rows, numbers continue across the pages (1..30, 31..60, ...)
  signin: (g) => {
    const R = SIGNIN_ROWS;
    const table = (start) => tableHtml(g.lists.tableHeads, start, R, ` style="--rows:${R}"`);
    return `<div class="sign">${table(g.page * 2 * R)}${table(g.page * 2 * R + R)}</div>`;
  },
  // one ruled table of 20 rows
  table: (g) => tableHtml(g.lists.tableHeads, g.page * TABLE_ROWS, TABLE_ROWS, ""),
};
export default inside;

// header kind per style
export const HEADERS = { new: "wide", minimalist: "tight", journal: "tight", prompts: "tight", signin: "tight", table: "tight" };

// guests an inside page holds, for the "about N guests" estimate
export const perPage = (style, opt) =>
  style === "journal" ? 10 : style === "signin" ? 2 * SIGNIN_ROWS : style === "table" ? TABLE_ROWS : opt.cols * opt.rows;

// css shared by the card styles, then each style's own; every rule is under .gb-page
const CARD_BASE = `
.gb-page .cards { position: absolute; left: 16mm; top: 28.5mm; width: 265mm; height: 158mm; z-index: 2; display: grid;
  grid-template-columns: repeat(var(--cols), 1fr); grid-template-rows: repeat(var(--rows), 1fr); gap: var(--gap); }
.gb-page .pcard { position: relative; min-width: 0; min-height: 0; }
.gb-page .pc-in { height: 100%; display: flex; flex-direction: column; }
.gb-page .row { display: flex; align-items: flex-end; gap: 1.6mm; height: 7mm; flex: none; min-width: 0; }
.gb-page .row span { font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.8mm; line-height: 1;
  color: var(--brown); white-space: nowrap; padding-bottom: 0.4mm; }
.gb-page .row i { flex: 1; min-width: 0; height: 100%; border-bottom: 0.35mm dotted var(--honey); }
.gb-page .row.msg span { font-family: "Dancing Script", cursive; font-style: normal; font-weight: 700; font-size: 5.6mm;
  color: var(--olive); padding-bottom: 0.2mm; }
.gb-page .row.msg i { border-bottom: 0.3mm solid rgba(168, 181, 138, 0.95); }
.gb-page .pc-in .lines { flex: 1;
  background-image: repeating-linear-gradient(to bottom, transparent 0 6.7mm, rgba(168, 181, 138, 0.95) 6.7mm 7mm); }
`;

const NEW = `
.gb-page.gb-new .pcard { padding: 1.7mm;
  background: repeating-linear-gradient(-45deg, #f5c6a5 0 3mm, #fff 3mm 6mm, var(--sage) 6mm 9mm, #fff 9mm 12mm);
  box-shadow: 0 0 2.6mm 0.3mm rgba(168, 181, 138, 0.3), 0 0.5mm 1.4mm rgba(90, 70, 50, 0.08); }
.gb-page.gb-new .pc-in { padding: 1.6mm 4mm 2mm; background: #fff; overflow: hidden; }
`;

// minimalist and journal share the plain card rules (the journal page only uses the sources' leftovers)
const PLAIN = `
.gb-page:is(.gb-minimalist, .gb-journal, .gb-prompts) .pcard { background: #fff; }
.gb-page:is(.gb-minimalist, .gb-prompts) .pcard .dash { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.gb-page:is(.gb-minimalist, .gb-prompts) .pcard .dash rect { fill: none; stroke: rgba(217, 164, 65, 0.8); stroke-width: 0.2mm; stroke-dasharray: 0.9mm 0.7mm; }
.gb-page:is(.gb-minimalist, .gb-prompts) .pcard .pin { position: absolute; top: -3.2mm; right: 4mm; width: 8.6mm; height: 8.6mm; padding: 0.5mm;
  border-radius: 50%; background: #fff; }
.gb-page:is(.gb-minimalist, .gb-prompts) .pcard .pin svg { display: block; width: 100%; height: 100%; }
.gb-page:is(.gb-minimalist, .gb-journal, .gb-prompts) .pc-in { padding: 3mm 5mm 2.6mm; }
.gb-page:is(.gb-minimalist, .gb-journal, .gb-prompts) .row.msg span { font-size: 5mm; }
`;

const JOURNAL = `
.gb-page .jr { position: absolute; left: 16mm; top: 28.5mm; width: 265mm; height: 158mm; z-index: 2; display: grid;
  grid-template-columns: 1fr 1fr; column-gap: 16mm; }
.gb-page .jr::before { content: ""; position: absolute; left: 50%; top: 2mm; bottom: 2mm; border-left: 0.2mm dashed rgba(217, 164, 65, 0.8); }
.gb-page .jcol { display: flex; flex-direction: column; min-height: 0; }
.gb-page .jhint { margin: 0; font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.2mm; line-height: 1.2;
  color: var(--brown); text-align: center; }
.gb-page .jhint b { font-family: "Dancing Script", cursive; font-style: normal; font-weight: 700; font-size: 5mm; color: var(--olive); }
.gb-page .jlines { flex: 1; margin-top: 1mm;
  background-image: repeating-linear-gradient(to bottom, transparent 0 7.2mm, rgba(168, 181, 138, 0.9) 7.2mm 7.5mm); }
`;

const PROMPTS = `
.gb-page .row.q span { font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.8mm; color: var(--brown); padding-bottom: 0.4mm; }
.gb-page .row.msg:not(:has(span)) i { border-bottom: 0.3mm solid rgba(168, 181, 138, 0.95); }
.gb-page .row.chk { gap: 1.4mm; padding-left: 1mm; }
.gb-page .row.chk b { flex: none; width: 3.6mm; height: 3.6mm; margin-bottom: 0.8mm; border: 0.3mm solid var(--sage); border-radius: 0.8mm; }
.gb-page .row.chk em { font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.6mm; line-height: 1; color: var(--brown);
  margin-right: 3.4mm; padding-bottom: 0.4mm; }
${checkRowCss(".gb-page")}`;

const TABLES = `
.gb-page .tbl > div { min-width: 0; border-bottom: 0.25mm solid rgba(168, 181, 138, 0.9); }
.gb-page .tbl > div:not(.c1) { border-left: 0.2mm dashed rgba(217, 164, 65, 0.8); }
.gb-page .tbl .th { display: flex; align-items: center; justify-content: center; border-top: 0.4mm solid var(--sage); border-bottom: 0.4mm solid var(--sage);
  font-family: var(--f-ui); font-weight: 700; font-size: 3.4mm; letter-spacing: 0.35mm; text-transform: uppercase; color: var(--olive); }
.gb-page .tbl .no { display: flex; align-items: flex-end; justify-content: center; padding-bottom: 1.4mm; font-family: var(--f-serif); font-weight: 600;
  font-size: 4.2mm; line-height: 1; color: rgba(118, 84, 58, 0.7); font-variant-numeric: lining-nums tabular-nums; }
.gb-page.gb-table .tbl { position: absolute; left: 16mm; top: 29.5mm; width: 265mm; height: 156mm; z-index: 2; display: grid;
  grid-template-columns: 12mm 84mm minmax(0, 1fr) 52mm; grid-template-rows: 9mm repeat(20, minmax(0, 1fr)); }
.gb-page .sign { position: absolute; left: 16mm; top: 29.5mm; width: 265mm; height: 156mm; z-index: 2; display: grid;
  grid-template-columns: 1fr 1fr; column-gap: 11mm; }
.gb-page .sign::before { content: ""; position: absolute; left: 50%; top: 1mm; bottom: 1mm; border-left: 0.2mm dashed rgba(217, 164, 65, 0.8); }
.gb-page .sign .tbl { display: grid; grid-template-columns: 10mm minmax(0, 1fr) 40mm 34mm; grid-template-rows: 9mm repeat(var(--rows), minmax(0, 1fr)); min-width: 0; }
.gb-page .sign .tbl .th { font-size: 3.2mm; white-space: nowrap; }
.gb-page .sign .tbl .no { font-size: 4mm; }
`;

export const css = CARD_BASE + NEW + PLAIN + JOURNAL + PROMPTS + TABLES;
