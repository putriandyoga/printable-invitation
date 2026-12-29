// Pure ES module: usable from Node and the browser.
// Core thank-you cards: A6 (105 x 148 mm), four to an A4 sheet, printed on both sides. The front
// has a photo (the first pre-wedding photo by default) or, with "No photo", the couple's monogram,
// then "Thank you" and the names; the back carries the thank-you message, a blessing line and the
// couple's names.
import { makeFace } from "../layout.js";
import { photoOption, photoSlot, choosePhoto } from "../photoSlot.js";
import { stockOption, stockOf, readCouple, sheet, report, warningsOf, homeMarginOption, layoutFor, sheetPaper, flipOf, turnedNote, ALL_EVENTS, LANGS } from "../common.js";
import { textureOf } from "../tokens.js";

const CW = 105;
const CH = 148;
const PAPERS = [{ id: "a4", w: 210, h: 297 }];
// the piece's own grid of cards on a sheet of its paper (layoutFor fits the margin into it)
const GRID = () => ({ PW: 210, PH: 297, cw: CW, ch: CH, cols: 2, rows: 2 });
const TEXT_KEYS = ["core.thanks", "core.thanksMessage", "core.blessing", "core.blessingPlain", "core.withLove", "core.amp"];

export default function thankYou(env) {
  const { tokens, art } = env;
  const options = [stockOption(tokens), photoOption(), homeMarginOption()];

  function front(ctx, c, warnings) {
    const R = c.R;
    const stock = stockOf(tokens, ctx.options);
    const pick = choosePhoto(c.project, ctx.options.photo);
    if (pick.state === "none") {
      const face = makeFace(env, { w: CW, h: CH, stock, corners: { tl: 32, br: 32 }, warnings: [] });
      face.add(face.background());
      face.stack([
        { t: "draw", h: 34, draw: (cx, top) => art.monogram(cx, top + 17, 34, c.initials, face.paint) },
        { t: "space", h: 7 },
        { t: "text", text: R.t("core.thanks"), style: "title", size: 13 },
        { t: "space", h: 3 },
        { t: "couple", bride: c.bride, groom: c.groom, size: 5.4, ampSize: 5.6, w: 72 },
        { t: "space", h: 1.6 },
        { t: "text", text: c.dots, style: "label", size: 2.8 },
      ], {});
      face.accents([{ x: 86, y: 44, size: 5.4 }, { x: 18, y: 104, size: 4.4 }]);
      return face;
    }
    const face = makeFace(env, { w: CW, h: CH, stock, corners: { bl: 22, br: 26 }, warnings: [] });
    face.add(face.background());
    const box = { x: 14, y: 14, w: CW - 28, h: 80 };
    face.add(photoSlot({ ...ctx, art, paint: face.paint, card: tokens.card, warnings }, box).svg);
    // a corner laid over the photo's corner (art may leave it out: o.overPhoto)
    face.add(art.corner(CW, CH, 22, "tl", { ...face.paint, overPhoto: true }));
    face.stack([
      { t: "text", text: R.t("core.thanks"), style: "title", size: 11 },
      { t: "space", h: 1.6 },
      { t: "couple", bride: c.bride, groom: c.groom, size: 5, ampSize: 5.2, w: 64 },
      { t: "space", h: 1.4 },
      { t: "text", text: c.dots, style: "label", size: 2.7 },
    ], { top: box.y + box.h + 4 });
    return face;
  }

  function back(ctx, c) {
    const R = c.R;
    const stock = stockOf(tokens, ctx.options);
    const face = makeFace(env, { w: CW, h: CH, stock, corners: { tr: 24, bl: 24 }, warnings: [] });
    face.add(face.background({ texture: textureOf(tokens, "backs") }));
    face.stack([
      { t: "text", text: R.t("core.thanks"), style: "kicker", size: 3 },
      { t: "space", h: 4 },
      { t: "text", text: R.t("core.thanksMessage"), style: "body", size: 3.8, maxLines: 6, w: 70 },
      { t: "space", h: 3.5 },
      { t: "text", text: R.rel("core.blessing"), style: "small", size: 3.4, maxLines: 2, w: 70, over: { color: "muted" } },
      { t: "space", h: 5 },
      { t: "draw", h: 5, draw: (cx, top) => art.divider(cx, top + 2.5, 12, face.paint) },
      { t: "space", h: 3 },
      { t: "text", text: R.t("core.withLove"), style: "script", size: 5.2, over: { color: "script" } },
      { t: "space", h: 1 },
      { t: "couple", bride: c.bride, groom: c.groom, size: 5, ampSize: 5.2, w: 70 },
    ], {});
    return face;
  }

  function render(ctx) {
    const c = readCouple(ctx);
    const warnings = [];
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
    id: "thank-you",
    kind: "thank-you",
    name: "Thank-you cards",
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
