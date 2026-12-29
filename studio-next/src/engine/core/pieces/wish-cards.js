// Pure ES module: usable from Node and the browser.
// Core wish cards: A6 cards (148 x 105 mm, landscape), four to an A4 landscape sheet, single
// sided. Each card has the couple's names and date at the top, then rows to write on: from,
// address, wishes and blessings, marriage tips, and (option) a "who is more ...?" question with
// tick boxes, the questions in a per-couple order. An optional table sign comes first.
import { makeFace } from "../layout.js";
import { stockOption, stockOf, readCouple, sheet, report, warningsOf, intOption, shuffle, seedOf, homeMarginOption, layoutFor, sheetPaper, sheetLayout, turnedNote, HOME_MARGIN, ALL_EVENTS, LANGS } from "../common.js";
import { sheetSvg } from "../layout.js";
import { labelRow, tickRow, planTicks } from "./writing.js";
import { inFrame } from "./guest-book.js";

const CW = 148;
const CH = 105;
const PW = 297;
const PH = 210;
const PAPERS = [{ id: "a4-landscape", w: PW, h: PH }];
// the piece's own grid of cards on a sheet of its paper (layoutFor fits the margin into it)
const GRID = () => ({ PW, PH, cw: CW, ch: CH, cols: 2, rows: 2 });
// cards on a sheet, without and with the home-printer margin (the option's label says both)
const PER = sheetLayout({ PW, PH, cw: CW, ch: CH, cols: 2, rows: 2 }).per;
const PER_MARGIN = sheetLayout({ PW, PH, cw: CW, ch: CH, cols: 2, rows: 2, margin: HOME_MARGIN }).per;
const TEXT_KEYS = ["core.wishSign", "core.wishSignText", "core.wishRows", "core.questions", "core.who", "core.amp"];
const r2 = (n) => Math.round(n * 100) / 100;
const r4 = (n) => Math.round(n * 10000) / 10000;

// The table sign's page. With the white margin on, the sign is drawn a little smaller inside the
// margin, on the cards' sheet (turned a quarter when that sheet is turned): one PDF, one paper size.
function signSheet(svg, defs, lay, margin) {
  if (!margin) return sheetSvg(PW, PH, defs, [{ i: 0, x: 0, y: 0, w: PW, h: PH, svg }], "");
  const [sw, sh] = lay.turned ? [PH, PW] : [PW, PH];
  const k = Math.min((lay.PW - 2 * HOME_MARGIN) / sw, (lay.PH - 2 * HOME_MARGIN) / sh);
  const x = (lay.PW - sw * k) / 2;
  const y = (lay.PH - sh * k) / 2;
  const at = lay.turned ? `translate(${r2(x + sw * k)} ${r2(y)}) rotate(90) scale(${r4(k)})` : `translate(${r2(x)} ${r2(y)}) scale(${r4(k)})`;
  const d = String(defs || "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lay.PW} ${lay.PH}" width="${lay.PW}mm" height="${lay.PH}mm">` +
    (/^\s*<defs\b/.test(d) ? d : d ? `<defs>${d}</defs>` : "") + `<g data-sign="1" transform="${at}">${svg}</g></svg>`;
}

export default function wishCards(env) {
  const { tokens, art } = env;
  const options = [
    stockOption(tokens),
    { key: "sheets", label: `Sheets of cards (${PER} cards each, ${PER_MARGIN} with the white margin for home printers)`, type: "number", default: 10, min: 1, max: 120 },
    { key: "question", label: "A \"who is more ...?\" question on each card", type: "bool", default: true },
    { key: "sign", label: "Table sign as the first page", type: "bool", default: true },
    homeMarginOption(),
  ];

  // The card without its question: frame, corners, header and the writing rows.
  function card(ctx, c, q, whoList) {
    const R = c.R;
    const face = makeFace(env, { w: CW, h: CH, stock: stockOf(tokens, ctx.options), corners: { tl: 16, tr: 16, bl: 16, br: 16 }, warnings: [] });
    face.add(face.background());
    const s = face.safe;
    const head = face.stack([
      { t: "couple", bride: c.bride, groom: c.groom, size: 5.2, ampSize: 5.8, w: 96 },
      { t: "text", text: c.date, style: "label", size: 2.6 },
    ], { top: s.y - 0.5, bottom: s.y + 13, align: "top", id: "head" });
    const tone = face.tone;
    const ry = r2(head.bottom + 1.6);
    face.add(`<path d="M${r2(CW / 2 - 38)} ${ry}H${r2(CW / 2 - 16)}M${r2(CW / 2 + 16)} ${ry}H${r2(CW / 2 + 38)}" stroke="${tone.accent}" stroke-width=".3" stroke-linecap="round" fill="none"/>`);
    const x = 19;
    const w = CW - 38;
    const [from, address, wishes, tips] = R.list("core.wishRows");
    const lines = [[from], [address], [wishes, true], [""], [""], [tips, true], [""]];
    // long names on the tick row take more lines: their room comes off the writing rows
    const ticks = planTicks(face, whoList, w - 0.6, { size: 3.4 });
    const bottom = s.y + s.h + 0.5 - (q ? 11.6 + ticks.extra : 0);
    const top = ry + 1.5;
    const rh = Math.min(8.2, (bottom - top) / lines.length);
    let y = top;
    let out = "";
    lines.forEach(([label, msg], k) => {
      out += labelRow(face, `r${k}`, label ? `${label}:` : "", x, w, y, rh, { msg, size: msg ? 4.4 : 3.6 });
      y += rh;
    });
    if (q) {
      out += face.fitLine("q", q, x, y + 0.6, w, "small", { size: 3.5, anchor: "start", lh: 4.8 }).svg;
      out += tickRow(face, "who", whoList, x + 0.6, w - 0.6, y + 5 + ticks.extra, 6.2, { size: 3.4 });
    }
    face.add(out);
    return face;
  }

  function sign(ctx, c) {
    const R = c.R;
    const face = makeFace(env, { w: PW, h: PH, stock: stockOf(tokens, ctx.options), corners: { tl: 54, tr: 38, bl: 38, br: 54 }, warnings: [] });
    face.add(face.background());
    face.stack([
      { t: "text", text: R.t("core.wishSign"), style: "title", size: 20, maxLines: 2, w: 180 },
      { t: "space", h: 4 },
      { t: "text", text: R.t("core.wishSignText"), style: "body", size: 6, maxLines: 3, w: 170 },
      { t: "space", h: 7 },
      { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 30, face.paint) },
      { t: "space", h: 7 },
      { t: "couple", bride: c.bride, groom: c.groom, size: 12, ampSize: 12, w: 180 },
      { t: "space", h: 2 },
      { t: "text", text: c.date, style: "kicker", size: 3.6 },
    ], inFrame(face));
    face.accents([{ x: 240, y: 96, size: 6.4 }, { x: 56, y: 128, size: 5 }]);
    return face;
  }

  function render(ctx) {
    const c = readCouple(ctx);
    const R = c.R;
    const opts = ctx.options || {};
    const sheets = intOption(opts.sheets, 1, 120, 10);
    const ask = opts.question !== false;
    const warnings = [];
    if (!c.iso) warnings.push("No event date yet: the cards print without a date");
    const cx = { ...ctx, options: opts };
    const questions = ask ? shuffle(R.list("core.questions").filter(Boolean), seedOf(c.iso)) : [];
    const whoList = R.list("core.who").filter(Boolean).slice(0, 3);
    // one face per question (the order repeats after the last one); no question: one face for all
    const lay = layoutFor(opts, GRID());
    const per = lay.per;
    const distinct = questions.length ? Math.min(questions.length, sheets * per) : 1;
    const faces = [];
    for (let i = 0; i < distinct; i++) faces.push(card(cx, c, questions[i] || "", whoList));
    const defs = art.defs(faces[0].paint);
    const pages = [];
    let signFace = null;
    if (opts.sign !== false) {
      signFace = sign(cx, c);
      pages.push({ w: lay.PW, h: lay.PH, svg: signSheet(signFace.svg(), defs, lay, opts.homeMargin === true), label: `Table sign${turnedNote(lay)}` });
    }
    const svgs = faces.map((f) => f.svg());
    for (let p = 0; p < sheets; p++) {
      pages.push(sheet({
        PW: lay.PW, PH: lay.PH, cw: CW, ch: CH, cols: lay.cols, rows: lay.rows, edge: lay.edge, defs,
        faces: Array.from({ length: per }, (_, i) => svgs[(p * per + i) % svgs.length]),
        label: `Cards, sheet ${p + 1} of ${sheets} (${per} cards)${turnedNote(lay)}`,
      }));
    }
    const named = { card: faces[0] };
    if (signFace) named.sign = signFace;
    const out = report({ w: CW, h: CH }, per, named);
    out.cards = sheets * per;
    return { pages, warnings: warningsOf(warnings, ...faces, signFace), layout: out };
  }

  return {
    id: "wish-cards",
    kind: "wish-cards",
    name: "Wish cards",
    supports: { events: ALL_EVENTS, langs: LANGS },
    papers: PAPERS,
    // the sheet the PDF really prints on: the paper turned when the margin turns the sheet
    sheetFor: (paper, options) => sheetPaper(paper, layoutFor(options, GRID(paper))),
    defaultPaper: "a4-landscape",
    bleed: false,
    stocks: tokens.stocks.map((s) => s.id),
    options,
    textKeys: TEXT_KEYS,
    render,
  };
}
