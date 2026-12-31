// Pure ES module: usable from Node and the browser.
// Wish cards: an optional table sign, then A4 landscape sheets of four A6 cards (2 x 2, no gap).
// Ported from wish-cards.html. Each sheet is one HTML page: the card art is SVG, the writing rows
// are HTML laid over it, as in the source. All css is scoped under .wc-page (the page shares a
// shadow root with the frame's crop-mark wrapper).
import { fill, textVars, escHtml } from "../../../engine/text.js";
import { firstDate } from "../../../engine/events.js";
import { SYMBOLS, bouquet, corners, frame, divider, names, namesLayout, namesSvg, cutMarks } from "../flora.js";
import { HOME_MARGIN, homeMarginOption, sheetLayout, sheetPaper, turnedNote } from "../../../engine/core/common.js";
import { cutMarks as marginMarks } from "../../../engine/core/layout.js";
import { MIN_MM } from "../wrap.js";

const W = 297;
const H = 210;
const CW = 148.5; // card
const CH = 105;
const POS = [[0, 0], [CW, 0], [0, CH], [CW, CH]];
const f = (n) => Math.round(n * 100) / 100;
// With the home-printer margin the cards go on the sheet turned upright, inside the margin.
const MARGIN_LAY = sheetLayout({ PW: W, PH: H, cw: CW, ch: CH, cols: 2, rows: 2, margin: HOME_MARGIN });

const OPTIONS = [
  { key: "sheets", label: `Sheets of cards (4 cards each, ${MARGIN_LAY.per} with the white margin for home printers)`, type: "number", default: 45, min: 1, max: 120 },
  { key: "sign", label: "Table sign as the first sheet", type: "bool", default: true },
  homeMarginOption(),
];

function optionsWithDefaults(given) {
  const o = given || {};
  const n = Math.round(Number("sheets" in o ? o.sheets : 45));
  return {
    sheets: Number.isFinite(n) ? Math.max(1, Math.min(120, n)) : 45,
    sign: "sign" in o ? !!o.sign : true,
    homeMargin: o.homeMargin === true,
  };
}

// The source page's deterministic shuffle: a linear congruential generator, Fisher-Yates from the end.
// Same float arithmetic as the page, so the orders match. Returns a new list.
export function shuffle(list, seed) {
  const out = list.slice();
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
}

// the date as DDMMYYYY, e.g. 2027-01-17 -> 17012027
export function seedOf(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? Number(m[3] + m[2] + m[1]) : 0;
}

export const css = `
.wc-page { --honey: #d9a441; --sage: #a8b58a; --olive: #68794d; --brown: #76543a;
  --f-serif: "Cormorant Garamond", Georgia, serif; --f-ui: "DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  position: relative; width: 297mm; height: 210mm; overflow: hidden; background: #fff;
  font-family: var(--f-ui); color: var(--brown); line-height: 1.5; font-style: normal; font-weight: 400; text-align: left; }
.wc-page, .wc-page *, .wc-page *::before, .wc-page *::after { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.wc-page .art { position: absolute; left: 0; top: 0; width: 297mm; height: 210mm; display: block; z-index: 1; }
.wc-page .wc { position: absolute; width: 148.5mm; height: 105mm; }
.wc-page .wc .art { width: 148.5mm; height: 105mm; }
.wc-page .wc .pc-in { position: absolute; left: 19mm; right: 19mm; top: 24.5mm; height: 63mm; z-index: 2; display: flex; flex-direction: column; }
.wc-page .wc .row { height: 7mm; }
.wc-page .row { display: flex; align-items: flex-end; gap: 1.6mm; height: 7mm; flex: none; min-width: 0; }
.wc-page .row span { font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.8mm; line-height: 1;
  color: var(--brown); white-space: nowrap; padding-bottom: 0.4mm; }
.wc-page .row i { flex: 1; min-width: 0; height: 100%; border-bottom: 0.35mm dotted var(--honey); }
.wc-page .row.msg span { font-family: "Dancing Script", cursive; font-style: normal; font-weight: 700; font-size: 5mm; color: var(--olive); padding-bottom: 0.2mm; }
.wc-page .row.msg i { border-bottom: 0.3mm solid rgba(168, 181, 138, 0.95); }
.wc-page .row.q span { font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.8mm; color: var(--brown); padding-bottom: 0.4mm; }
.wc-page .row.msg:not(:has(span)) i { border-bottom: 0.3mm solid rgba(168, 181, 138, 0.95); }
.wc-page .row.chk { gap: 1.4mm; padding-left: 1mm; }
.wc-page .row.chk b { flex: none; width: 3.6mm; height: 3.6mm; margin-bottom: 0.8mm; border: 0.3mm solid var(--sage); border-radius: 0.8mm; }
.wc-page .row.chk em { font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.6mm; line-height: 1;
  color: var(--brown); margin-right: 3.4mm; padding-bottom: 0.4mm; }
.wc-page .row.chk.wrap { height: auto; min-height: 7mm; align-items: flex-start; padding-top: 2.2mm; }
.wc-page .row.chk.wrap b { margin-bottom: 0; }
.wc-page .row.chk.wrap em { white-space: normal; line-height: 1.1; }
.wc-page .cut { position: absolute; inset: 0; width: 297mm; height: 210mm; z-index: 3; pointer-events: none; }
`;

const svgWrap = (inner) =>
  `<svg class="art" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
const pageHtml = (inner, lay) =>
  `<div class="wc-page"${lay ? ` style="width:${lay.PW}mm; height:${lay.PH}mm"` : ""}><svg width="0" height="0" style="position:absolute" aria-hidden="true">${SYMBOLS}</svg>${inner}</div>`;

// The table sign on the upright sheet: a quarter turn, scaled to keep inside the margin.
const signScale = (lay) => f(Math.min((lay.PW - 2 * HOME_MARGIN) / H, (lay.PH - 2 * HOME_MARGIN) / W));
function turnedSign(svg, lay) {
  const k = signScale(lay);
  const left = f((lay.PW - H * k) / 2 + H * k);
  const top = f((lay.PH - W * k) / 2);
  return `<div data-sign="1" style="position:absolute; left:0; top:0; width:${W}mm; height:${H}mm; transform-origin:0 0; transform:translate(${left}mm, ${top}mm) rotate(90deg) scale(${k})">${svg}</div>`;
}

// min: 7 pt on paper in the sign's units (the margin layout prints it turned and scaled down).
function signSvg(t, v, min) {
  const cx = W / 2;
  const head = (y, text, size) =>
    `<text x="${cx}" y="${y}" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-style="italic" font-weight="600" font-size="${size}" fill="#76543A">${escHtml(text)}</text>`;
  let s = frame(W, H, 16) + corners(W, H, 56);
  s += `<text x="${cx}" y="78" text-anchor="middle" font-family="Dancing Script,cursive" font-weight="700" font-size="27" fill="#68794D">${escHtml(t.signTitle)}</text>`;
  s += head(94, t.signText, 7.4) + head(103.5, t.signText2, 7.4);
  s += divider(cx, 115, 40);
  s += names(cx, 137, 17, v.BRIDE, v.GROOM, { amp: 20, ls: 1, maxW: W - 52, min });
  // the source prints its English cover date here, whatever the language
  if (v.DATE_EN)
    s += `<text x="${cx + 0.8}" y="151" text-anchor="middle" font-family="DM Sans,sans-serif" font-weight="700" font-size="5" letter-spacing="1.6" fill="#76543A">${escHtml(v.DATE_EN)}</text>`;
  return svgWrap(s);
}

function cardArt(v) {
  const cx = CW / 2;
  const m = 6;
  const n = 8.2;
  const S = 17;
  const a = 4.5;
  let s =
    `<rect x="${m}" y="${m}" width="${CW - 2 * m}" height="${CH - 2 * m}" rx="2.5" fill="none" stroke="#A8B58A" stroke-width=".3"/>` +
    `<rect x="${n}" y="${n}" width="${f(CW - 2 * n)}" height="${f(CH - 2 * n)}" rx="1.8" fill="none" stroke="rgba(217,164,65,.8)" stroke-width=".2" stroke-dasharray=".9 .7"/>`;
  s += bouquet(a, a, S) + bouquet(CW - a, a, S, { sx: -1 }) + bouquet(a, CH - a, S, { sy: -1 }) + bouquet(CW - a, CH - a, S, { sx: -1, sy: -1 });
  // long names on two or three lines go up from the one line's place, clear of the date below
  const lay = namesLayout(5.4, v.BRIDE, v.GROOM, { amp: 6.4, ls: 0.5, maxW: CW - 46 });
  const nl = lay.lines.length;
  s += nl === 1 ? namesSvg(cx, 16.2, lay) : namesSvg(cx, f(17 - (nl - 1) * lay.size * 1.2), lay, { at: "top", lh: 1.2 });
  s += `<path d="M${cx - 36} 20.6H${cx - 19}M${cx + 19} 20.6H${cx + 36}" stroke="#D9A441" stroke-width=".3" stroke-linecap="round" opacity=".85"/>`;
  if (v.DATE)
    s += `<text x="${cx + 0.4}" y="21.7" text-anchor="middle" font-family="DM Sans,sans-serif" font-weight="700" font-size="2.8" letter-spacing=".8" fill="#76543A">${escHtml(v.DATE)}</text>`;
  return `<svg class="art" viewBox="0 0 ${CW} ${CH}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}</svg>`;
}

function render(ctx) {
  const opt = optionsWithDefaults(ctx.options);
  const texts = ctx.texts || {};
  const v = textVars(ctx.project, ctx.lang);
  const warnings = [];
  const iso = firstDate(ctx.project.events);
  if (!iso) warnings.push("No event date yet: the cards print without a date and the questions use a standard order");

  const t = {
    signTitle: fill(texts["wishCards.signTitle"], v),
    signText: fill(texts["wishCards.signText"], v),
    signText2: fill(texts["wishCards.signText2"], v),
  };
  const rows = (texts["wishCards.rows"] || []).map((s) => fill(s, v));
  const who = (texts["wishCards.who"] || []).map((s) => fill(s, v));
  const questions = shuffle((texts["wishCards.questions"] || []).map((s) => fill(s, v)), seedOf(iso));

  const art = cardArt(v);
  const line = (label, cls) =>
    `<div class="row${cls ? " " + cls : ""}">${label ? `<span>${escHtml(label)}</span>` : ""}<i></i></div>`;
  const card = (q, [x, y]) =>
    `<div class="wc" style="left:${x}mm;top:${y}mm">${art}<div class="pc-in">` +
    line(rows[0]) + line(rows[1]) + line(rows[2], "msg") + line("", "msg") + line("", "msg") + line(rows[3], "msg") + line("", "msg") +
    (q ? `<div class="row q"><span>${escHtml(q)}</span></div>` : "") +
    `<div class="row chk">${who.map((w) => `<b></b><em>${escHtml(w)}</em>`).join("")}</div>` +
    `</div></div>`;
  const lay = opt.homeMargin ? MARGIN_LAY : null;
  const per = lay ? lay.per : 4;
  // the cards' places: the source's 2 x 2, or the margin layout's grid centred on the upright sheet
  const pos = lay
    ? Array.from({ length: per }, (_, i) => [f((lay.PW - lay.cols * CW) / 2 + (i % lay.cols) * CW), f((lay.PH - lay.rows * CH) / 2 + Math.floor(i / lay.cols) * CH)])
    : POS;
  const marks = lay
    ? `<svg class="cut" viewBox="0 0 ${lay.PW} ${lay.PH}" style="width:${lay.PW}mm; height:${lay.PH}mm" aria-hidden="true">${marginMarks(lay.PW, lay.PH, CW, CH, lay.cols, lay.rows, HOME_MARGIN)}</svg>`
    : cutMarks(W, H, 2, 2);
  const sheet = (p) => {
    let h = "";
    for (let i = 0; i < per; i++) h += card(questions.length ? questions[(p * per + i) % questions.length] : "", pos[i]);
    return h + marks;
  };
  const PW = lay ? lay.PW : W;
  const PH = lay ? lay.PH : H;
  const note = lay ? turnedNote(lay) : "";

  const pages = [];
  if (opt.sign) pages.push({ w: PW, h: PH, html: pageHtml(lay ? turnedSign(signSvg(t, v, MIN_MM / signScale(lay)), lay) : signSvg(t, v, MIN_MM), lay), label: `Table sign${note}` });
  for (let p = 0; p < opt.sheets; p++) {
    pages.push({ w: PW, h: PH, html: pageHtml(sheet(p), lay), label: `Cards, sheet ${p + 1} of ${opt.sheets} (${per} cards)${note}` });
  }
  return { pages, warnings };
}

// Not in the source, which let long names wrap up into the question above them: the answer row's
// names ("bride", "groom", "both") share one size, from 4.6 mm down to 7 pt while the row is too
// wide for them on one line each; if they are still too wide, they wrap, and the row grows down
// from its place (into the room under the card's lines), never up over the question.
export function fit(root) {
  for (const row of root.querySelectorAll(".row.chk")) {
    const ems = [...row.querySelectorAll("em")];
    row.classList.remove("wrap");
    ems.forEach((e) => { e.style.fontSize = ""; e.style.whiteSpace = "nowrap"; });
    const over = () => row.scrollWidth > row.clientWidth + 1;
    let size = 4.6;
    while (over() && size > MIN_MM + 0.001) {
      size = Math.max(MIN_MM, Math.round((size - 0.1) * 100) / 100);
      ems.forEach((e) => (e.style.fontSize = size + "mm"));
    }
    if (over()) {
      row.classList.add("wrap");
      // names wrap at their spaces; one word ("Dua-duanya") is not broken at its hyphen
      ems.forEach((e) => (e.style.whiteSpace = /\s/.test(e.textContent.trim()) ? "" : "nowrap"));
    }
  }
}

export default {
  id: "wish-cards",
  kind: "wish-cards",
  name: "Wish cards",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: [{ id: "a4-landscape", w: W, h: H }],
  // the sheet the PDF really prints on: with the margin, the sheet turned upright
  sheetFor: (paper, options) => (options.homeMargin === true ? sheetPaper(paper, MARGIN_LAY) : paper),
  bleed: false,
  stocks: ["ivory"],
  options: OPTIONS,
  textKeys: ["wishCards.signTitle", "wishCards.signText", "wishCards.signText2", "wishCards.questions", "wishCards.rows", "wishCards.who"],
  css,
  render,
  fit,
};
