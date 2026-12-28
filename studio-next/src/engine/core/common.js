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

/**
 * One sheet of cards. faces: an svg per card slot (null leaves the slot empty).
 * Returns the page { w, h, svg, label, duplex? }.
 */
export function sheet({ PW, PH, cw, ch, cols, rows, defs, faces, back = false, label, duplex }) {
  const at = grid(PW, PH, cw, ch, cols, rows, { back });
  const cards = at.map((p) => ({ ...p, svg: faces[p.i] })).filter((c) => c.svg != null);
  const page = { w: PW, h: PH, svg: sheetSvg(PW, PH, defs, cards, cutMarks(PW, PH, cw, ch, cols, rows)), label };
  if (duplex) page.duplex = duplex;
  return page;
}

// The layout report a render returns next to its pages (tests read the boxes and the safe area).
export function report(card, perSheet, faces) {
  const boxes = [];
  for (const [side, f] of Object.entries(faces)) if (f) for (const b of f.boxes) boxes.push({ ...b, side });
  const first = Object.values(faces).find(Boolean);
  return { card, perSheet, safe: first ? first.safe : null, boxes, faces: Object.fromEntries(Object.entries(faces).filter(([, f]) => f).map(([k, f]) => [k, { safe: f.safe, keepOut: f.keepOut }])) };
}

// Collects the faces' notes into the render's warnings, once each.
export function warningsOf(list, ...faces) {
  const out = [...list];
  for (const f of faces) if (f) out.push(...f.notes);
  return [...new Set(out)];
}
