// Pure ES module: usable from Node and the browser.
// Core wish cards: A6 cards (148 x 105 mm, landscape), four to an A4 landscape sheet, single
// sided. Each card has the couple's names and date at the top, then rows to write on: from,
// address, wishes and blessings, marriage tips, and (option) a "who is more ...?" question with
// tick boxes, the questions in a per-couple order. An optional table sign comes first.
import { makeFace } from "../layout.js";
import { stockOption, stockOf, readCouple, sheet, report, warningsOf, intOption, shuffle, seedOf, ALL_EVENTS, LANGS } from "../common.js";
import { sheetSvg } from "../layout.js";
import { labelRow, tickRow } from "./writing.js";

const CW = 148;
const CH = 105;
const PW = 297;
const PH = 210;
const PAPERS = [{ id: "a4-landscape", w: PW, h: PH }];
const TEXT_KEYS = ["core.wishSign", "core.wishSignText", "core.wishRows", "core.questions", "core.who", "core.amp"];
const r2 = (n) => Math.round(n * 100) / 100;

export default function wishCards(env) {
  const { tokens, art } = env;
  const options = [
    stockOption(tokens),
    { key: "sheets", label: "Sheets of cards (4 cards each)", type: "number", default: 10, min: 1, max: 120 },
    { key: "question", label: "A \"who is more ...?\" question on each card", type: "bool", default: true },
    { key: "sign", label: "Table sign as the first page", type: "bool", default: true },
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
    const bottom = s.y + s.h + 0.5 - (q ? 11.6 : 0);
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
      out += tickRow(face, "who", whoList, x + 0.6, w - 0.6, y + 5, 6.2, { size: 3.4 });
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
    ], {});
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
    const distinct = questions.length ? Math.min(questions.length, sheets * 4) : 1;
    const faces = [];
    for (let i = 0; i < distinct; i++) faces.push(card(cx, c, questions[i] || "", whoList));
    const defs = art.defs(faces[0].paint);
    const pages = [];
    let signFace = null;
    if (opts.sign !== false) {
      signFace = sign(cx, c);
      pages.push({ w: PW, h: PH, svg: sheetSvg(PW, PH, defs, [{ i: 0, x: 0, y: 0, w: PW, h: PH, svg: signFace.svg() }], ""), label: "Table sign" });
    }
    const svgs = faces.map((f) => f.svg());
    for (let p = 0; p < sheets; p++) {
      pages.push(sheet({
        PW, PH, cw: CW, ch: CH, cols: 2, rows: 2, defs,
        faces: [0, 1, 2, 3].map((i) => svgs[(p * 4 + i) % svgs.length]),
        label: `Cards, sheet ${p + 1} of ${sheets}`,
      }));
    }
    const named = { card: faces[0] };
    if (signFace) named.sign = signFace;
    const lay = report({ w: CW, h: CH }, 4, named);
    lay.cards = sheets * 4;
    return { pages, warnings: warningsOf(warnings, ...faces, signFace), layout: lay };
  }

  return {
    id: "wish-cards",
    kind: "wish-cards",
    name: "Wish cards",
    supports: { events: ALL_EVENTS, langs: LANGS },
    papers: PAPERS,
    defaultPaper: "a4-landscape",
    bleed: false,
    stocks: tokens.stocks.map((s) => s.id),
    options,
    textKeys: TEXT_KEYS,
    render,
  };
}
