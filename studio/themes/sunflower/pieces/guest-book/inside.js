// Pure ES module: usable from Node and the browser.
// The guest book's inside pages, one function per style: inside.<style>(g) -> html for the writing area
// (the header, frame and thanks line are the engine's). g = { t, opt, page } where t holds the filled,
// unescaped texts and opt the resolved options. Each style also has a css block (scoped by the style's
// class on the page root) and a header kind: "wide" (new) or "tight" (the others), as in the sources.
// Ported from guest-book-new.html, guest-book-minimalist.html and guest-book-journal.html.
import { escHtml } from "../../../../shared/text.js";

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
};
export default inside;

// header kind per style
export const HEADERS = { new: "wide", minimalist: "tight", journal: "tight" };

// guests an inside page holds, for the "about N guests" estimate
export const perPage = (style, opt) => (style === "journal" ? 10 : opt.cols * opt.rows);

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
.gb-page.gb-minimalist .pcard, .gb-page.gb-journal .pcard { background: #fff; }
.gb-page.gb-minimalist .pcard .dash { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.gb-page.gb-minimalist .pcard .dash rect { fill: none; stroke: rgba(217, 164, 65, 0.8); stroke-width: 0.2mm; stroke-dasharray: 0.9mm 0.7mm; }
.gb-page.gb-minimalist .pcard .pin { position: absolute; top: -3.2mm; right: 4mm; width: 8.6mm; height: 8.6mm; padding: 0.5mm;
  border-radius: 50%; background: #fff; }
.gb-page.gb-minimalist .pcard .pin svg { display: block; width: 100%; height: 100%; }
.gb-page.gb-minimalist .pc-in, .gb-page.gb-journal .pc-in { padding: 3mm 5mm 2.6mm; }
.gb-page.gb-minimalist .row.msg span, .gb-page.gb-journal .row.msg span { font-size: 5mm; }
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

export const css = CARD_BASE + NEW + PLAIN + JOURNAL;
