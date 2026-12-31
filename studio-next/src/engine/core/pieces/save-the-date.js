// Pure ES module: usable from Node and the browser.
// Core save the date: A6 cards (105 x 148 mm), four to an A4 sheet, printed on both sides. The
// front shows a photo (the first pre-wedding photo by default) with the names and the date, or,
// with "No photo", a type-led front; the back has a few words, a calendar of the month with the
// day marked, the place and "formal invitation to follow".
import { makeFace, styleOf, TYPE } from "../layout.js";
import { photoOption, photoSlot, choosePhoto } from "../photoSlot.js";
import { stockOption, stockOf, readCouple, sheet, report, warningsOf, homeMarginOption, layoutFor, sheetPaper, flipOf, turnedNote, ALL_EVENTS, LANGS } from "../common.js";
import { eventRows } from "../texts.js";
import { textureOf } from "../tokens.js";

const CW = 105;
const CH = 148;
const PAPERS = [{ id: "a4", w: 210, h: 297 }];
// the piece's own grid of cards on a sheet of its paper (layoutFor fits the margin into it)
const GRID = () => ({ PW: 210, PH: 297, cw: CW, ch: CH, cols: 2, rows: 2 });
const TEXT_KEYS = ["core.saveTheDate", "core.stdMessage", "core.stdMessagePlain", "core.formalFollows", "core.weekdays", "core.amp"];
const r2 = (n) => Math.round(n * 100) / 100;

// The month's calendar: title, weekday letters, the days with the wedding day marked.
export function calendar(face, env, c, cx, top, width) {
  const { art } = env;
  const dw = c.dw;
  if (!dw) return "";
  const year = dw.year;
  const month = Number(c.iso.slice(5, 7));
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const dim = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cw = width / 7;
  const x0 = cx - width / 2;
  const tone = face.tone;
  // type roles a theme can change (layout.js TYPE): calMonth, calWeekday, calDay and calMark
  const own = (env.tokens && env.tokens.type) || {};
  const head = styleOf(env.tokens, "calMonth");
  const wk = styleOf(env.tokens, "calWeekday");
  const day = styleOf(env.tokens, "calDay");
  const mark = { ...day, ...TYPE.calMark, ...(own.calMark || {}) };
  let s = face.line("cal.month", c.month, cx, top, width, head, head.size, 6);
  const letters = c.R.list("core.weekdays");
  letters.slice(0, 7).forEach((l, i) => {
    s += face.line(`cal.wd${i}`, l, x0 + cw * (i + 0.5), top + 7, cw, wk, wk.size, 4);
  });
  s += `<path d="M${r2(x0 + 1)} ${r2(top + 11.6)}H${r2(x0 + width - 1)}" stroke="${tone.line}" stroke-width=".25" fill="none"/>`;
  const rowH = 5.6;
  for (let n = 1; n <= dim; n++) {
    const k = first + n - 1;
    const x = x0 + cw * ((k % 7) + 0.5);
    const y = top + 13 + Math.floor(k / 7) * rowH;
    if (n === dw.day) {
      const rr = Math.min(cw, rowH) * 0.5;
      const cy = y + rowH / 2 - 0.1;
      s += `<circle cx="${r2(x)}" cy="${r2(cy)}" r="${r2(rr)}" fill="${tone.day}"/>`;
      // the theme's motif beside the disc, centred on its own row (clear of the dates above and below)
      const ms = r2(Math.min(cw, rowH) * 0.4);
      s += art.motif(r2(x + rr + 0.3 + ms / 2), r2(cy), ms, face.paint);
      s += face.line(`cal.d${n}`, String(n), x, y, cw, mark, mark.size, rowH);
    } else s += face.line(`cal.d${n}`, String(n), x, y, cw, day, day.size, rowH);
  }
  return s;
}
export function calendarHeight(c) {
  if (!c.dw) return 0;
  const year = c.dw.year;
  const month = Number(c.iso.slice(5, 7));
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const dim = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return 13 + Math.ceil((first + dim) / 7) * 5.6;
}

export default function saveTheDate(env) {
  const { tokens, art } = env;
  const options = [stockOption(tokens), photoOption(), homeMarginOption()];

  function front(ctx, c, warnings) {
    const R = c.R;
    const stock = stockOf(tokens, ctx.options);
    const pick = choosePhoto(c.project, ctx.options.photo);
    if (pick.state === "none") {
      const face = makeFace(env, { w: CW, h: CH, stock, corners: { tl: 34, br: 34 }, warnings: [] });
      face.add(face.background());
      face.stack([
        { t: "text", text: R.t("core.saveTheDate"), style: "title", size: 12.5 },
        { t: "space", h: 4 },
        { t: "couple", bride: c.bride, groom: c.groom, stacked: true, size: 9.5, ampSize: 8, w: 74 },
        { t: "space", h: 5 },
        { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 18, face.paint) },
        { t: "space", h: 4 },
        { t: "text", text: c.dots, style: "bigdate", size: 6.4 },
      ], {});
      face.accents([{ x: 88, y: 46, size: 5.6 }, { x: 17, y: 100, size: 4.4 }]);
      return face;
    }
    const face = makeFace(env, { w: CW, h: CH, stock, corners: { bl: 24, br: 18 }, warnings: [] });
    face.add(face.background());
    const box = { x: 14, y: 14, w: CW - 28, h: 76 };
    face.add(photoSlot({ ...ctx, art, paint: face.paint, card: tokens.card, warnings }, box).svg);
    // a corner laid over the photo's corner (art may leave it out: o.overPhoto)
    face.add(art.corner(CW, CH, 24, "tr", { ...face.paint, overPhoto: true }));
    face.stack([
      { t: "text", text: R.t("core.saveTheDate"), style: "title", size: 9 },
      { t: "space", h: 1.5 },
      { t: "couple", bride: c.bride, groom: c.groom, size: 6.2, ampSize: 6.2, w: 78 },
      { t: "space", h: 2.4 },
      { t: "text", text: c.dots, style: "bigdate", size: 4.6 },
    ], { top: box.y + box.h + 5 });
    return face;
  }

  function back(ctx, c) {
    const R = c.R;
    const stock = stockOf(tokens, ctx.options);
    const face = makeFace(env, { w: CW, h: CH, stock, corners: { tr: 24, bl: 24 }, warnings: [] });
    face.add(face.background({ texture: textureOf(tokens, "backs") }));
    const ev = eventRows(c.project, R);
    const ch = calendarHeight(c);
    face.stack([
      { t: "text", text: R.rel("core.stdMessage"), style: "body", size: 3.7, maxLines: 4, w: 70 },
      { t: "space", h: 5 },
      ...(ch ? [{ t: "draw", h: ch, draw: (cx, top, h, aw) => calendar(face, env, c, cx, top, Math.min(66, aw)) }, { t: "space", h: 4 }] : []),
      { t: "text", text: ev.venue, style: "detail", size: 3.8, maxLines: 2, w: 74 },
      // a full address (kelurahan to postcode) needs a third line to stay above 7 pt, as on the brochure
      { t: "text", text: ev.address, style: "small", size: 3.1, maxLines: 3, w: 74 },
      { t: "space", h: 4 },
      { t: "draw", h: 5, draw: (cx, top) => art.divider(cx, top + 2.5, 12, face.paint) },
      { t: "space", h: 2.5 },
      { t: "text", text: R.t("core.formalFollows"), style: "script", size: 5, over: { color: "script" } },
    ], {});
    return face;
  }

  function render(ctx) {
    const c = readCouple(ctx);
    const warnings = [];
    if (!c.iso) warnings.push("No event date yet: the cards print without a date and calendar");
    const opts = ctx.options || {};
    const fr = front({ ...ctx, options: opts }, c, warnings);
    const bk = back({ ...ctx, options: opts }, c);
    const defs = art.defs(fr.paint);
    const lay = layoutFor(opts, GRID());
    const common = { PW: lay.PW, PH: lay.PH, cw: CW, ch: CH, cols: lay.cols, rows: lay.rows, edge: lay.edge, defs };
    const flip = flipOf(lay, "long");
    const f = fr.svg();
    const b = bk.svg();
    const pages = [
      sheet({ ...common, faces: Array(lay.per).fill(f), label: `Fronts${turnedNote(lay)}` }),
      sheet({ ...common, faces: Array(lay.per).fill(b), back: true, label: `Backs (print both sides, flipping on the ${flip} edge)${turnedNote(lay)}`, duplex: flip }),
    ];
    return { pages, warnings: warningsOf(warnings, fr, bk), layout: report({ w: CW, h: CH }, lay.per, { front: fr, back: bk }) };
  }

  return {
    id: "save-the-date",
    kind: "save-the-date",
    name: "Save the date",
    supports: { events: ALL_EVENTS, langs: LANGS },
    papers: PAPERS,
    // the sheet the PDF really prints on: the paper turned when the margin turns the sheet
    sheetFor: (paper, options) => sheetPaper(paper, layoutFor(options, GRID(paper))),
    defaultPaper: "a4",
    bleed: false,
    stocks: tokens.stocks.map((s) => s.id),
    options,
    textKeys: TEXT_KEYS,
    render,
  };
}
