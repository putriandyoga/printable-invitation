// Pure ES module: usable from Node and the browser.
// Core table numbers: A6 standing cards (105 x 148 mm), one number each, four to an A4 sheet;
// `count` cards from table 1.
import { makeFace } from "../layout.js";
import { stockOption, stockOf, readCouple, sheet, report, warningsOf, homeMarginOption, layoutFor, sheetPaper, turnedNote, ALL_EVENTS, LANGS } from "../common.js";

const CW = 105;
const CH = 148;
const PAPERS = [{ id: "a4", w: 210, h: 297 }];
// the piece's own grid of cards on a sheet of its paper (layoutFor fits the margin into it)
const GRID = () => ({ PW: 210, PH: 297, cw: CW, ch: CH, cols: 2, rows: 2 });
const TEXT_KEYS = ["core.table", "core.amp"];
const MAX = 100;

export function countOf(options) {
  const n = Math.round(Number(options && options.count));
  return Number.isFinite(n) ? Math.max(1, Math.min(MAX, n)) : 10;
}

export default function tableNumbers(env) {
  const { tokens, art } = env;
  const options = [
    stockOption(tokens),
    { key: "count", label: "How many tables", type: "number", default: 10, min: 1, max: MAX },
    homeMarginOption(),
  ];

  function card(ctx, c, n) {
    const stock = stockOf(tokens, ctx.options);
    const face = makeFace(env, { w: CW, h: CH, stock, corners: { tl: 32, br: 32 }, warnings: [] });
    face.add(face.background());
    face.stack([
      { t: "text", text: c.R.t("core.table"), style: "kicker", size: 4, over: { track: 0.32 } },
      { t: "space", h: 1 },
      { t: "text", text: String(n), style: "number", size: String(n).length > 2 ? 34 : 46 },
      { t: "space", h: 3 },
      { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 16, face.paint) },
      { t: "space", h: 4 },
      { t: "couple", bride: c.bride, groom: c.groom, size: 4.4, ampSize: 4.8, w: 66 },
      { t: "space", h: 1 },
      { t: "text", text: c.dots, style: "label", size: 2.6 },
    ], {});
    face.accents([{ x: 86, y: 42, size: 5.4 }, { x: 18, y: 106, size: 4.4 }]);
    return face;
  }

  function render(ctx) {
    const c = readCouple(ctx);
    const count = countOf(ctx.options);
    const faces = [];
    for (let n = 1; n <= count; n++) faces.push(card(ctx, c, n));
    const defs = art.defs(faces[0].paint);
    const lay = layoutFor(ctx.options, GRID());
    const per = lay.per;
    const pages = [];
    for (let p = 0; p * per < count; p++) {
      const group = faces.slice(p * per, p * per + per);
      const from = p * per + 1;
      const to = p * per + group.length;
      pages.push(sheet({
        PW: lay.PW, PH: lay.PH, cw: CW, ch: CH, cols: lay.cols, rows: lay.rows, edge: lay.edge, defs,
        faces: Array.from({ length: per }, (_, i) => (group[i] ? group[i].svg() : null)),
        label: (from === to ? `Table ${from}` : `Tables ${from} to ${to}`) + turnedNote(lay),
      }));
    }
    const named = Object.fromEntries(faces.map((f, i) => [`table${i + 1}`, f]));
    return { pages, warnings: warningsOf([], ...faces), layout: report({ w: CW, h: CH }, per, named) };
  }

  return {
    id: "table-numbers",
    kind: "table-numbers",
    name: "Table numbers",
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
