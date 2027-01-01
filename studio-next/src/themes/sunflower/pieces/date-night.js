// Pure ES module: usable from Node and the browser.
// Date night cards: an optional table sign, an optional sheet of 4 round jar labels, then A4 landscape
// sheets of nine 99 x 70 mm cards (3 x 3, no gap). Ported from date-night-cards.html. Each sheet is one
// HTML page: the art is SVG, the writing rows are HTML laid over it, as in the source. All css is
// scoped under .dn-page (the page shares a shadow root with the frame's crop-mark wrapper).
import { fill, textVars, escHtml } from "../../../engine/text.js";
import { firstDate } from "../../../engine/events.js";
import { SYMBOLS, bouquet, corners, frame, divider, names, namesLayout, namesSvg, cutMarks, textLines } from "../flora.js";
import { MIN_MM } from "../wrap.js";

const W = 297;
const H = 210;
const CW = 99; // card
const CH = 70;
const f = (n) => Math.round(n * 100) / 100;
const SERIF = 'font-family="Cormorant Garamond,Georgia,serif" font-style="italic" font-weight="600"';

const OPTIONS = [
  { key: "sheets", label: "Sheets of cards (9 cards each)", type: "number", default: 20, min: 1, max: 120 },
  { key: "sign", label: "Table sign as the first sheet", type: "bool", default: true },
  { key: "labels", label: "Sheet of 4 round jar labels", type: "bool", default: true },
];

function optionsWithDefaults(given) {
  const o = given || {};
  const n = Math.round(Number("sheets" in o ? o.sheets : 20));
  return {
    sheets: Number.isFinite(n) ? Math.max(1, Math.min(120, n)) : 20,
    sign: "sign" in o ? !!o.sign : true,
    labels: "labels" in o ? !!o.labels : true,
  };
}

export const css = `
.dn-page { --honey: #d9a441; --sage: #a8b58a; --olive: #68794d; --brown: #76543a;
  --f-serif: "Cormorant Garamond", Georgia, serif; --f-ui: "DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  position: relative; width: 297mm; height: 210mm; overflow: hidden; background: #fff;
  font-family: var(--f-ui); color: var(--brown); line-height: 1.5; font-style: normal; font-weight: 400; text-align: left; }
.dn-page, .dn-page *, .dn-page *::before, .dn-page *::after { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.dn-page .art { position: absolute; left: 0; top: 0; width: 297mm; height: 210mm; display: block; z-index: 1; }
.dn-page .dc { position: absolute; width: 99mm; height: 70mm; }
.dn-page .dc .art { width: 99mm; height: 70mm; }
.dn-page .dc .in { position: absolute; left: 9mm; right: 9mm; top: 16.5mm; z-index: 2; display: flex; flex-direction: column; }
.dn-page .row { display: flex; align-items: flex-end; gap: 1.6mm; height: 7mm; flex: none; min-width: 0; }
.dn-page .row span { font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.6mm; line-height: 1;
  color: var(--brown); white-space: nowrap; padding-bottom: 0.4mm; }
.dn-page .row i { flex: 1; min-width: 0; height: 100%; border-bottom: 0.3mm solid rgba(168, 181, 138, 0.95); }
.dn-page .row.chk { gap: 1.3mm; padding-bottom: 0.3mm; }
.dn-page .row.chk b { flex: none; width: 3.4mm; height: 3.4mm; margin-bottom: 0.6mm; border: 0.3mm solid var(--sage); border-radius: 0.7mm; }
.dn-page .row.chk em { font-family: "Dancing Script", cursive; font-style: normal; font-weight: 700; font-size: 4.6mm; line-height: 1;
  color: var(--olive); margin-right: 2.6mm; }
.dn-page .row.from i { border-bottom: 0.35mm dotted var(--honey); }
.dn-page .cut { position: absolute; inset: 0; width: 297mm; height: 210mm; z-index: 3; pointer-events: none; }
`;

const svgWrap = (inner) =>
  `<svg class="art" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
const pageHtml = (inner) =>
  `<div class="dn-page"><svg width="0" height="0" style="position:absolute" aria-hidden="true">${SYMBOLS}</svg>${inner}</div>`;

function signSvg(t, v) {
  const cx = W / 2;
  let s = frame(W, H, 16) + corners(W, H, 56);
  s += `<text x="${cx}" y="64" text-anchor="middle" font-family="Dancing Script,cursive" font-weight="700" font-size="17" fill="#68794D">${escHtml(t.title)}</text>`;
  t.signLines.forEach((line, i) => {
    s += `<text x="${cx}" y="${80 + i * 9.5}" text-anchor="middle" ${SERIF} font-size="7" fill="#76543A">${escHtml(line)}</text>`;
  });
  t.examples.forEach((line, i) => {
    s += `<text x="${cx}" y="${f(113 + i * 7.6)}" text-anchor="middle" ${SERIF} font-size="5.6" fill="#68794D">${escHtml(line)}</text>`;
  });
  s += divider(cx, 133, 40);
  s += names(cx, 151, 15, v.BRIDE, v.GROOM, { amp: 18, ls: 1, maxW: W - 66 });
  if (v.DATE)
    s += `<text x="${cx + 0.8}" y="162" text-anchor="middle" font-family="DM Sans,sans-serif" font-weight="700" font-size="4.6" letter-spacing="1.5" fill="#76543A">${escHtml(v.DATE)}</text>`;
  return svgWrap(s);
}

function label(cx, cy, t, v) {
  const R = 44;
  let s =
    `<circle cx="${cx}" cy="${cy}" r="${R + 1}" fill="#fff" stroke="#cfc6b8" stroke-width=".2" stroke-dasharray="1.5 1.2"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R - 2}" fill="none" stroke="#A8B58A" stroke-width=".45"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${f(R - 4.2)}" fill="none" stroke="#D9A441" stroke-width=".26" stroke-dasharray=".86 1.2"/>`;
  s += `<use href="#sf" x="${cx - 8}" y="${cy - 31}" width="16" height="16"/>`;
  s += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-family="Dancing Script,cursive" font-weight="700" font-size="10.5" fill="#68794D">${escHtml(t.labelTitle)}</text>`;
  s += `<text x="${cx}" y="${cy + 11}" text-anchor="middle" ${SERIF} font-size="4.6" fill="#76543A">${escHtml(t.labelSub)}</text>`;
  s += `<path d="M${cx - 18} ${cy + 15.5}H${cx + 18}" stroke="#D9A441" stroke-width=".3" stroke-linecap="round" opacity=".85"/>`;
  const lay = labelNames(v);
  const ys = lay.lines.length === 1 ? [23] : lay.lines.map((_, i) => f(LABEL_TOP + i * lay.size * LABEL_LH));
  s += lay.lines.length === 1 ? namesSvg(cx, cy + 23, lay) : namesSvg(cx, f(cy + ys[0]), lay, { at: "top", lh: LABEL_LH });
  if (v.dots)
    s += `<text x="${f(cx + 0.4)}" y="${f(cy + Math.min(ys[ys.length - 1] + 6, DOTS_MAX))}" text-anchor="middle" font-family="DM Sans,sans-serif" font-weight="600" font-size="2.8" letter-spacing=".9" fill="#68794D">${escHtml(v.dots)}</text>`;
  return s;
}

// The jar label's names: one line, as the source has it, while they fit 60 mm at 7 pt or more;
// else two to four lines stacked down from below the gold rule, each as wide as the circle allows
// at its depth (the chord of a circle LABEL_R from the centre, 1.8 mm inside the dotted ring).
// The date under them is part of the room: no name line goes below LINES_MAX, so the date
// (6 under the last line, but at most DOTS_MAX) always clears the names and stays in the ring.
export const LABEL_R = 44 - 6;
export const LABEL_TOP = 20.5; // the first line's baseline below the centre
export const LABEL_LH = 1.25;
export const LINES_MAX = 31.5; // the lowest baseline a name line may have
export const DOTS_MAX = 35; // the date's lowest baseline
const chord = (d) => 2 * Math.sqrt(Math.max(0, LABEL_R * LABEL_R - d * d));
// the room of line i of n, with the lines laid at `size`: none below LINES_MAX
const roomAt = (size) => (i, n) => {
  if (n === 1) return 60;
  const base = LABEL_TOP + i * size * LABEL_LH;
  return base > LINES_MAX + 1e-9 ? 0 : chord(base + 0.35 * size);
};
const labelCache = new Map();
export function labelNames(v) {
  const key = v.BRIDE + "\n" + v.GROOM;
  if (labelCache.has(key)) return labelCache.get(key);
  const lay = (s) => namesLayout(5.4, v.BRIDE, v.GROOM, { amp: 6.4, ls: 0.5, maxW: roomAt(s), maxLines: 4, more: true });
  // the room depends on the size the lines get (a larger size moves them down, where the circle is
  // narrower): the largest size s at which the lines laid out for the room at s fit it, printed at s
  let out = lay(5.4);
  if (out.lines.length > 1) {
    let lo = MIN_MM, hi = 5.4;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      if (lay(mid).size >= mid) lo = mid;
      else hi = mid;
    }
    const at = lay(lo);
    // rounded down to 0.01, but never under 7 pt
    const size = Math.max(Math.floor(lo * 100) / 100, Math.ceil(MIN_MM * 100) / 100);
    const k = size / at.size;
    out = k >= 1 ? at : { ...at, size, amp: Math.round(at.amp * k * 100) / 100, ls: Math.round(at.ls * k * 1000) / 1000 };
  }
  if (labelCache.size > 200) labelCache.clear();
  labelCache.set(key, out);
  return out;
}

function labelsSvg(t, v) {
  return svgWrap([[74.25, 52.5], [222.75, 52.5], [74.25, 157.5], [222.75, 157.5]].map(([x, y]) => label(x, y, t, v)).join(""));
}

function cardArt(t, rows) {
  const cx = CW / 2;
  const m = 4;
  const n = 5.8;
  let s =
    `<rect x="${m}" y="${m}" width="${CW - 2 * m}" height="${CH - 2 * m}" rx="2" fill="none" stroke="#A8B58A" stroke-width=".3"/>` +
    `<rect x="${n}" y="${n}" width="${f(CW - 2 * n)}" height="${f(CH - 2 * n)}" rx="1.5" fill="none" stroke="rgba(217,164,65,.8)" stroke-width=".2" stroke-dasharray=".9 .7"/>`;
  s += bouquet(2.5, 2.5, 13) + bouquet(CW - 2.5, 2.5, 13, { sx: -1 });
  s += textLines(cx, 14.2, t.cardTitle, 7, CW - 32, { font: "script", weight: 700, lh: 1.15, maxLines: 2, attrs: 'text-anchor="middle" font-family="Dancing Script,cursive" font-weight="700" fill="#68794D"' });
  if (rows[4])
    s += `<text x="${CW - 9}" y="${CH - 7.6}" text-anchor="end" ${SERIF} font-size="3" fill="#A8B58A">${escHtml(rows[4])}</text>`;
  return `<svg class="art" viewBox="0 0 ${CW} ${CH}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}</svg>`;
}

function render(ctx) {
  const opt = optionsWithDefaults(ctx.options);
  const texts = ctx.texts || {};
  const v = textVars(ctx.project, ctx.lang);
  const warnings = [];
  if (!firstDate(ctx.project.events)) warnings.push("No event date yet: the sign and the jar labels print without a date");

  const list = (key) => (texts[key] || []).map((s) => fill(s, v));
  const t = {
    title: fill(texts["dateNight.title"], v),
    signLines: list("dateNight.signLines"),
    examples: list("dateNight.examples"),
    cardTitle: fill(texts["dateNight.cardTitle"], v),
    labelTitle: fill(texts["dateNight.labelTitle"], v),
    labelSub: fill(texts["dateNight.labelSub"], v),
  };
  const rows = list("dateNight.rows");

  const line = (label, cls) =>
    `<div class="row${cls ? " " + cls : ""}">${label ? `<span>${escHtml(label)}</span>` : ""}<i></i></div>`;
  const art = cardArt(t, rows);
  const card = (x, y) =>
    `<div class="dc" style="left:${x}mm;top:${y}mm">${art}<div class="in">` +
    line(rows[0]) + line("") +
    `<div class="row chk"><b></b><em>${escHtml(rows[1])}</em><b></b><em>${escHtml(rows[2])}</em></div>` +
    line("") + line("") + line(rows[3], "from") +
    `</div></div>`;
  let cards = "";
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cards += card(c * CW, r * CH);
  cards += cutMarks(W, H, 3, 3);

  const pages = [];
  if (opt.sign) pages.push({ w: W, h: H, html: pageHtml(signSvg(t, v)), label: "Table sign" });
  if (opt.labels) pages.push({ w: W, h: H, html: pageHtml(labelsSvg(t, v)), label: "Jar labels (sticker paper)" });
  for (let p = 0; p < opt.sheets; p++) {
    pages.push({ w: W, h: H, html: pageHtml(cards), label: `Cards, sheet ${p + 1} of ${opt.sheets}` });
  }
  return { pages, warnings };
}

export default {
  id: "date-night",
  kind: "extra",
  name: "Date night cards",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: [{ id: "a4-landscape", w: W, h: H }],
  bleed: false,
  stocks: ["ivory"],
  options: OPTIONS,
  textKeys: ["dateNight.title", "dateNight.signLines", "dateNight.examples", "dateNight.cardTitle", "dateNight.labelTitle", "dateNight.labelSub", "dateNight.rows"],
  css,
  render,
};
