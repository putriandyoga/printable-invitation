// Pure ES module: usable from Node and the browser.
// Core photo prints of the couple's pre-wedding photos, in two layouts:
//   polaroid  88 x 107 mm, a square photo over a caption strip (names and date), four to an A4
//             sheet, as many sheets as it takes
//   framed    an A5 print (148 x 210 mm) with the theme's frame, corners and photo frame, the names
//             and date under the photo, two to an A4 landscape sheet
// The photos option lists the files to print, in order; empty means every pre-wedding photo. With
// no photo at all the sheet prints placeholders and a warning.
import { makeFace } from "../layout.js";
import { photoSlot, preweddingPhotos } from "../photoSlot.js";
import { stockOption, stockOf, readCouple, sheet, report, warningsOf, ALL_EVENTS, LANGS } from "../common.js";

const LAYOUTS = {
  polaroid: { cw: 88, ch: 107, PW: 210, PH: 297, cols: 2, rows: 2 },
  framed: { cw: 148, ch: 210, PW: 297, PH: 210, cols: 2, rows: 1 },
};
const PAPERS = [{ id: "a4", w: 210, h: 297 }];
const TEXT_KEYS = ["core.amp"];
const MAX = 120;

// The files to print: the chosen ones that are still the couple's photos, else every pre-wedding
// photo. When every chosen photo is gone, it falls back to the pre-wedding photos too
// (`fellBack`), keeping the list of the gone ones.
export function photosToPrint(project, value) {
  const all = Array.isArray(project && project.photos) ? project.photos : [];
  const chosen = Array.isArray(value) ? value.filter((f) => typeof f === "string" && f) : [];
  if (!chosen.length) return { files: preweddingPhotos(project).slice(0, MAX), gone: [], fellBack: false };
  const files = chosen.filter((f) => all.includes(f)).slice(0, MAX);
  const gone = chosen.filter((f) => !all.includes(f));
  if (files.length) return { files, gone, fellBack: false };
  return { files: preweddingPhotos(project).slice(0, MAX), gone, fellBack: true };
}

export default function photoPrints(env) {
  const { tokens, art } = env;
  const options = [
    stockOption(tokens),
    { key: "layout", label: "Layout", type: "choice", default: "polaroid",
      choices: [{ value: "polaroid", label: "Polaroids, 4 on A4" }, { value: "framed", label: "Framed A5 prints, 2 on A4" }] },
    { key: "photos", label: "Photos to print", type: "photos", choicesFrom: "photos", default: [] },
    { key: "caption", label: "Names and date under each photo", type: "bool", default: true },
  ];

  // One print: file "" draws the placeholder.
  function print(ctx, c, layout, file, warnings) {
    const L = LAYOUTS[layout];
    const stock = stockOf(tokens, ctx.options);
    const caption = ctx.options.caption !== false;
    const slot = (face, box, card, frame) => photoSlot({
      ...ctx, project: file ? ctx.project : { photos: [] }, options: { photo: file }, art, paint: face.paint, card, warnings,
    }, { ...box, frame });
    if (layout === "polaroid") {
      const face = makeFace(env, { w: L.cw, h: L.ch, stock, corners: {}, m: 3.5, p: 2.5, warnings: [] });
      face.add(face.background({ frame: false }));
      const box = { x: 6, y: 6, w: L.cw - 12, h: L.cw - 12 };
      face.add(slot(face, box, "rect", false).svg);
      face.add(`<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="none" stroke="${face.tone.line}" stroke-width=".2"/>`);
      if (caption) {
        face.stack([
          { t: "couple", bride: c.bride, groom: c.groom, style: "script", ampStyle: "script", size: 6.2, ampSize: 6, w: 70, over: { color: "names" }, ampOver: { color: "accent" } },
          // script descenders (the Y and g of "Yoga") reach about 0.55 em under the baseline, past
          // the names' line box: room for them before the date's capitals
          { t: "space", h: 1.8 },
          { t: "text", text: c.dots, style: "label", size: 2.5 },
        ], { top: box.y + box.h + 2.5, bottom: L.ch - 4.5 });
      }
      return face;
    }
    const face = makeFace(env, { w: L.cw, h: L.ch, stock, corners: { tl: 30, br: 30 }, warnings: [] });
    face.add(face.background());
    const box = caption ? { x: 22, y: 22, w: L.cw - 44, h: 132 } : { x: 22, y: 26, w: L.cw - 44, h: 158 };
    face.add(slot(face, box, tokens.card, true).svg);
    if (caption) {
      face.stack([
        { t: "couple", bride: c.bride, groom: c.groom, size: 6.6, ampSize: 6.6, w: 100 },
        { t: "space", h: 1.5 },
        { t: "draw", h: 5, draw: (cx, top) => art.divider(cx, top + 2.5, 12, face.paint) },
        { t: "space", h: 1.2 },
        { t: "text", text: c.dots, style: "label", size: 2.7 },
      ], { top: box.y + box.h + 6 });
    }
    return face;
  }

  function render(ctx) {
    const c = readCouple(ctx);
    const opts = ctx.options || {};
    const layout = LAYOUTS[opts.layout] ? opts.layout : "polaroid";
    const L = LAYOUTS[layout];
    const per = L.cols * L.rows;
    const warnings = [];
    const { files, gone, fellBack } = photosToPrint(c.project, opts.photos);
    for (const f of gone) warnings.push(`The photo ${f} isn't one of this couple's photos any more, so it isn't printed`);
    const list = files.length ? files : Array(per).fill("");
    if (fellBack && files.length) warnings.push("None of the chosen photos are left, so every pre-wedding photo is printed. Choose again in Pieces.");
    else if (fellBack) warnings.push("None of the chosen photos are left: the prints show placeholders. Choose again in Pieces.");
    else if (!files.length) warnings.push("No pre-wedding photos yet: the prints show placeholders. Add photos in the Photos tab.");
    const cx = { ...ctx, options: opts };
    const faces = list.map((f) => print(cx, c, layout, f, warnings));
    const defs = art.defs(faces[0].paint);
    const pages = [];
    for (let p = 0; p * per < faces.length; p++) {
      const group = faces.slice(p * per, p * per + per);
      pages.push(sheet({
        PW: L.PW, PH: L.PH, cw: L.cw, ch: L.ch, cols: L.cols, rows: L.rows, defs,
        faces: Array.from({ length: per }, (_, i) => (group[i] ? group[i].svg() : null)),
        label: `${layout === "polaroid" ? "Polaroids" : "Framed prints"}, sheet ${p + 1} of ${Math.ceil(faces.length / per)}`,
      }));
    }
    const lay = report({ w: L.cw, h: L.ch }, per, { front: faces[0] });
    lay.layout = layout;
    lay.photos = files;
    return { pages, warnings: warningsOf(warnings, ...faces), layout: lay };
  }

  return {
    id: "photo-prints",
    kind: "photo-prints",
    name: "Photo prints",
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
