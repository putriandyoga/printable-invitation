// Pure ES module: usable from Node and the browser.
// Core welcome banner: one large page sized by its options (trim in cm, 75 x 100 by default,
// plus its own bleed, 5 mm by default, which the page already contains: the studio bleed does
// not apply). The design is laid out on a canvas whose short side is 150 units and scaled up
// uniformly onto the trim, so the type keeps its proportions at any size. All art is vector (the
// theme's corners, divider and accents); the only raster is the optional photo.
//   no photo: "Welcome", the couple's names with their parents, the date
//   photo:    the photo in the theme's window shape above (beside, on a wide banner) the names
import { makeFace } from "../layout.js";
import { photoOption, photoSlot } from "../photoSlot.js";
import { stockOption, stockOf, readCouple, report, warningsOf, ALL_EVENTS, LANGS } from "../common.js";
import { parentsLine } from "../texts.js";
import { textureOf } from "../tokens.js";

const UNIT = 150; // the canvas's short side
const TEXT_KEYS = ["core.welcome", "core.welcomeSub", "core.parents", "core.relation", "core.amp"];
const r2 = (n) => Math.round(n * 100) / 100;
const r5 = (n) => Math.round(n * 100000) / 100000;
const num = (v, d, lo, hi) => {
  const n = Number(v);
  return v !== "" && v != null && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};

export function sizes(options) {
  const o = options || {};
  return {
    widthCm: num(o.widthCm, 75, 5, 300),
    heightCm: num(o.heightCm, 100, 5, 300),
    bleedMm: num(o.bleedMm, 5, 0, 50),
  };
}

// The page: the trim plus the bleed on every side, in mm.
export function paperFor(options) {
  const o = sizes(options);
  return { id: "banner", w: r2(o.widthCm * 10 + 2 * o.bleedMm), h: r2(o.heightCm * 10 + 2 * o.bleedMm) };
}

export default function welcomeBanner(env) {
  const { tokens, art } = env;
  const options = [
    stockOption(tokens),
    // the banner prints without a photo unless one is chosen
    { ...photoOption("Photo"), default: "none", choices: [{ value: "none", label: "No photo" }, { value: "", label: "First pre-wedding photo" }] },
    { key: "widthCm", label: "Width in cm", type: "number", default: 75, min: 5, max: 300 },
    { key: "heightCm", label: "Height in cm", type: "number", default: 100, min: 5, max: 300 },
    { key: "bleedMm", label: "Bleed in mm", type: "number", default: 5, min: 0, max: 50 },
  ];

  function design(ctx, c, cw, ch, warnings) {
    const R = c.R;
    const cp = c.project.couple || {};
    const stock = stockOf(tokens, ctx.options);
    const wide = cw / ch > 1.15;
    const withPhoto = ctx.options.photo !== "none";
    const names = (size, nameW, parents) => [
      { t: "text", text: c.bride, style: "names", size, maxLines: 2, w: nameW },
      ...(parents ? [{ t: "space", h: 1.2 }, { t: "text", text: parentsLine(cp.bride, 0, R), style: "small", size: 3.6, maxLines: 2, w: nameW * 0.95 }] : []),
      { t: "space", h: 2.2 },
      { t: "text", text: R.t("core.amp"), style: "amp", size: size * 0.85 },
      { t: "space", h: 2.2 },
      { t: "text", text: c.groom, style: "names", size, maxLines: 2, w: nameW },
      ...(parents ? [{ t: "space", h: 1.2 }, { t: "text", text: parentsLine(cp.groom, 1, R), style: "small", size: 3.6, maxLines: 2, w: nameW * 0.95 }] : []),
    ];
    const tail = (half, size) => [
      { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, half, face.paint) },
      { t: "space", h: 5 },
      { t: "text", text: c.dots, style: "bigdate", size },
    ];
    let face;
    if (!withPhoto) {
      // a theme whose corner art is large can ask for smaller corners (tokens.bannerCorners)
      const corners = { tl: 52, tr: 34, bl: 34, br: 52, ...(tokens.bannerCorners || {}) };
      face = makeFace(env, { w: cw, h: ch, stock, corners, warnings: [] });
      face.add(face.background({ texture: textureOf(tokens, "banner") }));
      // the theme's emblem, a little smaller than on the invitation: the banner's stack is taller
      const em = tokens.emblem > 0 ? r2(tokens.emblem * 0.8) : 0;
      const emblem = em ? [{ t: "draw", h: em, draw: (cx, top) => art.motif(cx, top + em / 2, em, face.paint) }, { t: "space", h: 4 }] : [];
      face.stack([
        ...emblem,
        { t: "text", text: R.t("core.welcome"), style: "title", size: 19, maxLines: 2, w: 120 },
        { t: "space", h: 1.5 },
        { t: "text", text: R.t("core.welcomeSub"), style: "kicker", size: 3.6, maxLines: 2, w: 110 },
        { t: "space", h: 10 },
        ...names(13, 112, true),
        { t: "space", h: 9 },
        ...tail(28, 6),
      ], {});
      face.accents([{ x: cw - 24, y: ch * 0.34, size: 8 }, { x: 22, y: ch * 0.62, size: 6 }, { x: cw - 20, y: ch * 0.7, size: 5 }]);
      return face;
    }
    if (wide) {
      face = makeFace(env, { w: cw, h: ch, stock, corners: { tr: 40, br: 30 }, warnings: [] });
      face.add(face.background({ texture: textureOf(tokens, "banner") }));
      const box = { x: 20, y: 20, w: r2(Math.min(cw * 0.46, (ch - 40) * 1.25)), h: ch - 40 };
      face.add(photoSlot({ ...ctx, art, paint: face.paint, card: tokens.card, warnings }, box).svg);
      const left = box.x + box.w + 10;
      const right = face.safe.x + face.safe.w;
      face.stack([
        { t: "text", text: R.t("core.welcome"), style: "title", size: 19, maxLines: 2, w: right - left },
        { t: "space", h: 1.2 },
        { t: "text", text: R.t("core.welcomeSub"), style: "kicker", size: 3.8, maxLines: 2, w: right - left },
        { t: "space", h: 8 },
        { t: "couple", bride: c.bride, groom: c.groom, size: 14, ampSize: 12.5, w: right - left },
        { t: "space", h: 8 },
        ...tail(26, 6),
      ], { cx: (left + right) / 2, w: right - left });
      return face;
    }
    face = makeFace(env, { w: cw, h: ch, stock, corners: { bl: 40, br: 30 }, warnings: [] });
    face.add(face.background({ texture: textureOf(tokens, "banner") }));
    const box = { x: 24, y: 22, w: cw - 48, h: r2(Math.min(ch * 0.45, (cw - 48) * 1.1)) };
    face.add(photoSlot({ ...ctx, art, paint: face.paint, card: tokens.card, warnings }, box).svg);
    face.stack([
      { t: "text", text: R.t("core.welcome"), style: "title", size: 14, maxLines: 2, w: 120 },
      { t: "space", h: 1 },
      { t: "text", text: R.t("core.welcomeSub"), style: "kicker", size: 3.3, maxLines: 2, w: 110 },
      { t: "space", h: 5 },
      { t: "couple", bride: c.bride, groom: c.groom, size: 10.5, ampSize: 9.5, w: 116 },
      { t: "space", h: 5 },
      ...tail(24, 5),
    ], { top: box.y + box.h + 8 });
    return face;
  }

  function render(ctx) {
    const o = sizes(ctx.options);
    const paper = paperFor(o);
    const c = readCouple(ctx);
    const warnings = [];
    if (!c.iso) warnings.push("No event date yet: the banner prints without a date");
    const trimW = o.widthCm * 10;
    const trimH = o.heightCm * 10;
    const k = Math.min(trimW, trimH) / UNIT;
    const cw = r2(trimW / k);
    const ch = r2(trimH / k);
    const opts = ctx.options || {};
    const face = design({ ...ctx, options: opts }, c, cw, ch, warnings);
    const defs = String(art.defs(face.paint) || "");
    const b = o.bleedMm;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${paper.w} ${paper.h}" width="${paper.w}mm" height="${paper.h}mm">` +
      (/^\s*<defs\b/.test(defs) ? defs : defs ? `<defs>${defs}</defs>` : "") +
      // the bleed: the stock colour runs past the trim on every side
      `<rect width="${paper.w}" height="${paper.h}" fill="${face.tone.paper}"/>` +
      `<g data-card="0" data-w="${cw}" data-h="${ch}" transform="translate(${r2(b)} ${r2(b)}) scale(${r5(k)})">${face.svg()}</g></svg>`;
    const lay = report({ w: cw, h: ch }, 1, { front: face });
    lay.scale = r5(k);
    lay.trim = { w: trimW, h: trimH };
    lay.bleed = b;
    return { pages: [{ w: paper.w, h: paper.h, svg, label: "Welcome banner" }], warnings: warningsOf(warnings, face), layout: lay };
  }

  return {
    id: "welcome-banner",
    kind: "welcome-banner",
    name: "Welcome banner",
    supports: { events: ALL_EVENTS, langs: LANGS },
    papers: [{ id: "banner", w: 760, h: 1010 }],
    paperFor,
    bleed: "own",
    stocks: tokens.stocks.map((s) => s.id),
    options,
    textKeys: TEXT_KEYS,
    render,
  };
}
