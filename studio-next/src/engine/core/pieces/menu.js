// Pure ES module: usable from Node and the browser.
// Core menu cards: 99 x 210 mm, three to an A4 landscape sheet. The courses come from the text
// core.menu ([course, dishes separated by ", "]); the theme's sample menu prints with a warning.
import { makeFace } from "../layout.js";
import { stockOption, stockOf, readCouple, sheet, report, warningsOf, homeMarginOption, layoutFor, sheetPaper, turnedNote, ALL_EVENTS, LANGS } from "../common.js";

const CW = 99;
const CH = 210;
const PAPERS = [{ id: "a4-landscape", w: 297, h: 210 }];
// the piece's own grid of cards on a sheet of its paper (layoutFor fits the margin into it)
const GRID = () => ({ PW: 297, PH: 210, cw: CW, ch: CH, cols: 3, rows: 1 });
const TEXT_KEYS = ["core.menuTitle", "core.menuSub", "core.menu", "core.amp"];

export default function menu(env) {
  const { tokens, art } = env;
  const options = [stockOption(tokens), homeMarginOption()];

  function render(ctx) {
    const c = readCouple(ctx);
    const R = c.R;
    const warnings = [];
    const stock = stockOf(tokens, ctx.options);
    const courses = R.list("core.menu", { date: c.dateShort })
      .map((row) => (Array.isArray(row) ? row : [row, ""]))
      .filter((row) => row.some((x) => String(x).trim()))
      .slice(0, 6);
    // the couple's own menu lives in project.texts; without one the theme's sample prints
    const own = (ctx.project && ctx.project.texts) || {};
    if (courses.length && !Object.prototype.hasOwnProperty.call(own, "core.menu")) {
      warnings.push("Menu still shows the sample menu: change it in the Texts tab");
    }
    if (!courses.length) warnings.push("The menu has no courses yet: add them in the Texts tab");
    const face = makeFace(env, { w: CW, h: CH, stock, corners: { tl: 30, tr: 30, bl: 24, br: 24 }, warnings: [] });
    face.add(face.background());
    const step = courses.length > 4 ? 0.8 : 1;
    const rows = [
      { t: "text", text: R.t("core.menuTitle"), style: "title", size: 15 },
      { t: "space", h: 1 },
      { t: "text", text: c.dateShort ? R.t("core.menuSub", { date: c.dateShort }) : R.t("core.menuSub", { date: "" }).replace(/\s*·\s*$/, ""), style: "label", size: 2.8, maxLines: 2, w: 70 },
      { t: "space", h: 8 * step },
    ];
    courses.forEach(([course, dishes], i) => {
      if (i) rows.push({ t: "space", h: 3.5 * step }, { t: "draw", h: 5, draw: (cx, top) => art.divider(cx, top + 2.5, 9, face.paint) }, { t: "space", h: 3.5 * step });
      rows.push({ t: "text", text: course, style: "label", size: 2.9, over: { color: "label" }, w: 70 });
      rows.push({ t: "space", h: 1.6 });
      String(dishes || "").split(", ").map((d) => d.trim()).filter(Boolean).forEach((d) => {
        // one dish a line, each starting with a capital ("Nasi kuning, ayam bakar" -> two lines)
        rows.push({ t: "text", text: d.charAt(0).toLocaleUpperCase(c.R.lang === "en" ? "en" : "id") + d.slice(1), style: "detail", size: 4.2, maxLines: 2, w: 72, over: { weight: 600 } });
      });
    });
    rows.push({ t: "space", h: 10 * step });
    rows.push({ t: "couple", bride: c.bride, groom: c.groom, style: "names", size: 4, ampSize: 4.6, w: 66 });
    face.stack(rows, {});
    face.accents([{ x: 16, y: 176, size: 5.4 }, { x: 84, y: 172, size: 3.6 }, { x: 82, y: 58, size: 4 }]);
    const s = face.svg();
    const lay = layoutFor(ctx.options, GRID());
    const pages = [sheet({ PW: lay.PW, PH: lay.PH, cw: CW, ch: CH, cols: lay.cols, rows: lay.rows, edge: lay.edge, defs: art.defs(face.paint), faces: Array(lay.per).fill(s), label: `Menu cards${turnedNote(lay)}` })];
    return { pages, warnings: warningsOf(warnings, face), layout: report({ w: CW, h: CH }, lay.per, { front: face }) };
  }

  return {
    id: "menu",
    kind: "menu",
    name: "Menu cards",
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
