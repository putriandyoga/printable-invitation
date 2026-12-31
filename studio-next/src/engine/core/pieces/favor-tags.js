// Pure ES module: usable from Node and the browser.
// Core favor tags: 50 x 80 mm, twelve to an A4 sheet (4 x 3), printed on both sides, with a hole
// mark to punch for the ribbon. Front: the monogram, "Thank you" and a short line; back: the
// theme's pattern with the couple's names and date on a paper panel.
import { makeFace } from "../layout.js";
import { stockOption, stockOf, readCouple, sheet, report, warningsOf, ALL_EVENTS, LANGS } from "../common.js";

const CW = 50;
const CH = 80;
const PAPERS = [{ id: "a4", w: 210, h: 297 }];
const TEXT_KEYS = ["core.favorTitle", "core.favorSub", "core.favorSubPlain", "core.withLove", "core.amp"];
const HOLE = { x: 25, y: 8.5, r: 2.2 };
const r2 = (n) => Math.round(n * 100) / 100;

export default function favorTags(env) {
  const { tokens, art } = env;
  const options = [stockOption(tokens)];

  // The punch mark: a ring with a fine cross, on paper so it reads on a pattern too.
  const hole = (tone) =>
    `<g class="hole-mark"><circle cx="${HOLE.x}" cy="${HOLE.y}" r="${HOLE.r + 0.9}" fill="${tone.paper}"/>` +
    `<circle cx="${HOLE.x}" cy="${HOLE.y}" r="${HOLE.r}" fill="none" stroke="${tone.line}" stroke-width=".3"/>` +
    `<path d="M${HOLE.x - 0.8} ${HOLE.y}H${HOLE.x + 0.8}M${HOLE.x} ${HOLE.y - 0.8}V${HOLE.y + 0.8}" stroke="${tone.line}" stroke-width=".18"/></g>`;

  function front(ctx, c) {
    const stock = stockOf(tokens, ctx.options);
    const face = makeFace(env, { w: CW, h: CH, stock, corners: { bl: 14, br: 14 }, warnings: [] });
    face.add(face.background());
    face.add(hole(face.tone));
    face.stack([
      { t: "draw", h: 20, draw: (cx, top) => art.monogram(cx, top + 10, 20, c.initials, face.paint) },
      { t: "space", h: 2.5 },
      { t: "text", text: c.R.t("core.favorTitle"), style: "title", size: 7.2 },
      { t: "space", h: 0.6 },
      // a short thank-you on a small tag: two lines at full size read better than one shrunk
      { t: "text", text: c.R.rel("core.favorSub"), style: "small", size: 3, maxLines: 2, w: 34, shrink: 0.95 },
    ], { top: 14, bottom: CH - 15 });
    return face;
  }

  function back(ctx, c) {
    const stock = stockOf(tokens, ctx.options);
    const face = makeFace(env, { w: CW, h: CH, stock, corners: {}, warnings: [] });
    face.add(face.background({ pattern: 1, frame: false }));
    const panel = { x: 6.5, y: 20, w: 37, h: 48 };
    face.add(`<path d="${face.paint.shape(panel.x, panel.y, panel.w, panel.h)}" fill="${face.tone.paper}"/>`);
    face.add(art.photoFrame(panel.x + 1.6, panel.y + 1.6, panel.w - 3.2, panel.h - 3.2, face.paint));
    face.add(hole(face.tone));
    face.stack([
      { t: "text", text: c.R.t("core.withLove"), style: "script", size: 4, over: { color: "script" } },
      { t: "space", h: 1.2 },
      { t: "couple", bride: c.bride, groom: c.groom, stacked: true, size: 4.6, ampSize: 4.6, w: 29, nameLines: 3 },
      { t: "space", h: 1.6 },
      { t: "text", text: c.dots, style: "label", size: 2.6, w: 30, over: { track: 0.06 } },
    ], { top: panel.y + 4.5, bottom: panel.y + panel.h - 4.5, w: 30 });
    return face;
  }

  function render(ctx) {
    const c = readCouple(ctx);
    const fr = front(ctx, c);
    const bk = back(ctx, c);
    const defs = art.defs(fr.paint);
    const common = { PW: 210, PH: 297, cw: CW, ch: CH, cols: 4, rows: 3, defs };
    const f = fr.svg();
    const b = bk.svg();
    const pages = [
      sheet({ ...common, faces: Array(12).fill(f), label: "Fronts (punch the hole mark)" }),
      sheet({ ...common, faces: Array(12).fill(b), back: true, label: "Backs (print both sides, flipping on the long edge)", duplex: "long" }),
    ];
    return { pages, warnings: warningsOf([], fr, bk), layout: { ...report({ w: CW, h: CH }, 12, { front: fr, back: bk }), hole: { ...HOLE, r: r2(HOLE.r) } } };
  }

  return {
    id: "favor-tags",
    kind: "favor-tags",
    name: "Favor tags",
    supports: { events: ALL_EVENTS, langs: LANGS },
    papers: PAPERS,
    defaultPaper: "a4",
    bleed: false,
    stocks: tokens.stocks.map((s) => s.id),
    options,
    textKeys: TEXT_KEYS,
    render,
  };
}
