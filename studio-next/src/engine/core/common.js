// Pure ES module: usable from Node and the browser.
// What every core piece shares: the stock option, the per-render context (names, dates, texts,
// warnings) and the sheet assembly (cards on a grid, crop marks, the layout report for tests).
import { textVars, escHtml } from "../text.js";
import { dateWords } from "../dates.js";
import { firstDate } from "../events.js";
import { textReader } from "./texts.js";
import { grid, cutMarks, sheetSvg } from "./layout.js";

export const ALL_EVENTS = ["akad+resepsi", "resepsi", "other"];
export const LANGS = ["id", "en"];
const clean = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();

export function stockOption(tokens) {
  const stocks = tokens.stocks || [];
  return {
    key: "stock", label: "Card stock", type: "choice", default: stocks.length ? stocks[0].id : "",
    choices: stocks.map((s) => ({ value: s.id, label: s.label })),
  };
}
// The stock the couple chose, or the theme's first.
export function stockOf(tokens, options) {
  const v = options && options.stock;
  return (tokens.stocks || []).some((s) => s.id === v) ? v : (tokens.stocks || [{ id: "" }])[0].id;
}

/**
 * Everything a piece reads from the couple, once per render. Text comes back raw (escape when
 * inserting); initials come back escaped, as the art's monogram() expects them.
 */
export function readCouple(ctx) {
  const project = ctx.project || {};
  const couple = project.couple || {};
  const v = textVars(project, ctx.lang);
  const R = textReader(ctx, v);
  const short = (p) => clean(p && (p.short || p.full));
  const bride = short(couple.bride);
  const groom = short(couple.groom);
  const initial = (s) => escHtml(String(s).trim().charAt(0).toLocaleUpperCase("id"));
  const iso = firstDate(project.events);
  const dw = dateWords(iso, R.lang);
  return {
    project, v, R, bride, groom,
    initials: [initial(bride), initial(groom)],
    iso,
    date: dw ? dw.long : "",
    dateShort: dw ? dw.short : "",
    dots: dw ? [String(dw.day).padStart(2, "0"), iso.slice(5, 7), String(dw.year)].join(" · ") : "",
    month: dw ? `${dw.month} ${dw.year}` : "",
    dw,
  };
}

/* ---------- the white margin for home printers ---------- */
// Home printers leave about 3 to 5 mm of every sheet unprinted, so cards that fill the sheet get
// white edges on a dark stock. With the option on, a piece keeps every card this far inside the
// paper: fewer cards a sheet, on the sheet turned when that fits more.
export const HOME_MARGIN = 5;
export const homeMarginOption = () => ({ key: "homeMargin", label: "Leave a white margin for home printers", type: "bool", default: false });

/**
 * Where a piece's cards go on its sheets: its own grid (cols x rows on PW x PH), or with a margin,
 * as many cards as fit inside it, the sheet turned (PW and PH swapped) when that fits more.
 * edge: the margin the crop marks keep inside (0 without one).
 * @returns {{ PW: number, PH: number, cols: number, rows: number, per: number, turned: boolean, edge: number }}
 */
export function sheetLayout({ PW, PH, cw, ch, cols, rows, margin = 0 }) {
  const own = { PW, PH, cols, rows, per: cols * rows, turned: false, edge: 0 };
  if (!margin) return own;
  const fit = (W, H) => {
    const c = Math.floor((W - 2 * margin + 1e-9) / cw);
    const r = Math.floor((H - 2 * margin + 1e-9) / ch);
    return { c, r, n: Math.max(0, c) * Math.max(0, r) };
  };
  const a = fit(PW, PH);
  const b = fit(PH, PW);
  if (b.n > a.n) return { PW: PH, PH: PW, cols: b.c, rows: b.r, per: b.n, turned: true, edge: margin };
  return a.n ? { PW, PH, cols: a.c, rows: a.r, per: a.n, turned: false, edge: margin } : own;
}
// The sheet layout a piece's options ask for (homeMargin).
export const layoutFor = (options, grid) => sheetLayout({ ...grid, margin: options && options.homeMargin === true ? HOME_MARGIN : 0 });
// The paper a sheet really prints on: the piece's paper, or on a turned sheet that paper the other
// way round, named for how it lies ("A4 portrait"), so the studio's paper chip and the export's file
// name say what the PDF holds.
export function sheetPaper(paper, lay) {
  if (!lay || !lay.turned) return paper;
  const size = String(paper.id).split("-")[0];
  const way = lay.PW > lay.PH ? "landscape" : "portrait";
  return { id: `${size}-${way}`, name: `${size.toUpperCase()} ${way}`, w: lay.PW, h: lay.PH, turned: true };
}
// What a page label adds when the sheet is turned: the print dialog's paper chip still names the
// piece's paper (A4 landscape), so say which way round the page really is.
export const turnedNote = (lay) => (lay.turned ? `, sheet turned to ${lay.PW} × ${lay.PH} mm` : "");
// How the backs flip on a turned sheet: the columns still mirror, so the other edge.
export const flipOf = (lay, duplex) => (lay.turned ? (duplex === "long" ? "short" : "long") : duplex);

/**
 * One sheet of cards. faces: an svg per card slot (null leaves the slot empty).
 * Returns the page { w, h, svg, label, duplex? }.
 */
export function sheet({ PW, PH, cw, ch, cols, rows, defs, faces, back = false, label, duplex, edge = 0 }) {
  const at = grid(PW, PH, cw, ch, cols, rows, { back });
  const cards = at.map((p) => ({ ...p, w: cw, h: ch, svg: faces[p.i] })).filter((c) => c.svg != null);
  const page = { w: PW, h: PH, svg: sheetSvg(PW, PH, defs, cards, cutMarks(PW, PH, cw, ch, cols, rows, edge)), label };
  if (duplex) page.duplex = duplex;
  return page;
}

// The layout report a render returns next to its pages (tests read the boxes and the safe area).
// Each face also gives its own size (w, h): a brochure's panels are not all as wide as each other.
export function report(card, perSheet, faces) {
  const boxes = [];
  for (const [side, f] of Object.entries(faces)) if (f) for (const b of f.boxes) boxes.push({ ...b, side });
  const first = Object.values(faces).find(Boolean);
  return { card, perSheet, safe: first ? first.safe : null, boxes, faces: Object.fromEntries(Object.entries(faces).filter(([, f]) => f).map(([k, f]) => [k, { w: f.w, h: f.h, safe: f.safe, keepOut: f.keepOut }])) };
}

// Collects the faces' notes into the render's warnings, once each.
export function warningsOf(list, ...faces) {
  const out = [...list];
  for (const f of faces) if (f) out.push(...f.notes);
  return [...new Set(out)];
}

// A whole number option clamped to lo..hi (d when it isn't a number).
export function intOption(v, lo, hi, d) {
  const n = Math.round(Number(v));
  return v !== "" && v != null && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
}

// A deterministic shuffle (the wish cards' and guest book's questions in a per-couple order):
// a linear congruential generator, Fisher-Yates from the end, as Sunflower's wish cards do it.
export function shuffle(list, seed) {
  const out = list.slice();
  let s = seed;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
// The date as DDMMYYYY (2027-01-17 -> 17012027), the questions' seed.
export function seedOf(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? Number(m[3] + m[2] + m[1]) : 0;
}
