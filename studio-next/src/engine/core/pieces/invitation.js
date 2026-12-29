// Pure ES module: usable from Node and the browser.
// Core invitation: a 148 x 210 mm card printed on both sides, two to an A4 (or F4) landscape sheet.
// Page 1 holds the fronts, page 2 the backs (print both sides flipping on the short edge, then cut).
// Front layouts: classic (type and ornaments), photo-top (a photo window above the names) and
// photo-full (the photo fills the card, the names sit on a paper panel). The back carries the
// whole invitation: greeting, the couple with their parents, the events, the venue, the closing
// lines and the families.
import { makeFace } from "../layout.js";
import { photoOption, photoSlot } from "../photoSlot.js";
import { stockOption, stockOf, readCouple, sheet, report, warningsOf, homeMarginOption, layoutFor, sheetPaper, flipOf, turnedNote, ALL_EVENTS, LANGS } from "../common.js";
import { fullName, parentsLine, eventRows, families } from "../texts.js";
import { textureOf } from "../tokens.js";

const CW = 148;
const CH = 210;
const PAPERS = [
  { id: "a4-landscape", w: 297, h: 210 },
  { id: "f4-landscape", w: 330, h: 215 },
];
// the piece's own grid of cards on a sheet of its paper (layoutFor fits the margin into it)
const GRID = (paper) => ({ PW: paper.w, PH: paper.h, cw: CW, ch: CH, cols: 2, rows: 1 });
const TEXT_KEYS = [
  "core.weddingOf", "core.amp", "core.and", "core.bismillah", "core.opening", "core.openingPlain", "core.message", "core.messagePlain",
  "core.parents", "core.relation", "core.when", "core.whenPlain", "core.akad", "core.resepsi", "core.time", "core.timeOpen", "core.timeRange",
  "core.venue", "core.closing", "core.closingPlain", "core.wassalam", "core.families", "core.guestTo", "core.guest",
];
const LAYOUTS = ["classic", "photo-top", "photo-full"];

export default function invitation(env) {
  const { tokens, art } = env;
  const options = [
    stockOption(tokens),
    { key: "layout", label: "Front layout", type: "choice", default: "classic",
      choices: [{ value: "classic", label: "Classic" }, { value: "photo-top", label: "Photo on top" }, { value: "photo-full", label: "Full photo" }] },
    photoOption("Photo (photo layouts)"),
    { key: "guestLabel", label: "Space for the guest's name on the front", type: "bool", default: false },
    homeMarginOption(),
  ];

  function guestRows(c) {
    return [
      { t: "space", h: 6 },
      { t: "text", text: c.R.t("core.guestTo"), style: "small", size: 3.2 },
      { t: "draw", h: 13, draw: (cx, top, h, aw) => {
        const bw = Math.min(64, aw);
        return `<rect x="${cx - bw / 2}" y="${top + 1.5}" width="${bw}" height="${h - 3}" rx="1" fill="none" stroke="${c.face.tone.accent}" stroke-width=".3" stroke-dasharray=".8 .8"/>`;
      } },
      { t: "text", text: c.R.t("core.guest"), style: "small", size: 3.2 },
    ];
  }

  function front(ctx, c, layout, warnings) {
    const R = c.R;
    const stock = stockOf(tokens, ctx.options);
    const venue = eventRows(c.project, R).venue;
    const guest = ctx.options.guestLabel ? guestRows(c) : [];
    if (layout === "photo-full") {
      // the photo fills the card above a band of paper (a 6 mm paper border, so a printer's
      // unprintable edge never shows as an uneven white line after cutting)
      const band = ctx.options.guestLabel ? 92 : 64;
      const face = makeFace(env, { w: CW, h: CH, stock, corners: { bl: 22, br: 22 }, warnings: [] });
      c.face = face;
      face.add(face.background({ frame: false }));
      const box = { x: 6, y: 6, w: CW - 12, h: CH - 6 - band };
      face.add(photoSlot({ ...ctx, art, paint: face.paint, card: "rect", warnings }, { ...box, frame: false }).svg);
      face.stack([
        { t: "text", text: R.t("core.weddingOf"), style: "kicker" },
        { t: "space", h: 2.5 },
        { t: "couple", bride: c.bride, groom: c.groom, size: 9.5, ampSize: 8.6, w: 112 },
        { t: "space", h: 2 },
        { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 22, face.paint) },
        { t: "space", h: 1.5 },
        { t: "text", text: c.date, style: "date", size: 4.4 },
        { t: "text", text: venue, style: "small", size: 3.5, maxLines: 2, w: 96 },
        ...guest,
      ], { top: box.y + box.h + 5, bottom: CH - 9 });
      return face;
    }
    if (layout === "photo-top") {
      const face = makeFace(env, { w: CW, h: CH, stock, corners: { bl: 30, br: 24 }, warnings: [] });
      c.face = face;
      face.add(face.background());
      const box = { x: 21, y: 18, w: CW - 42, h: ctx.options.guestLabel ? 90 : 110 };
      const ph = photoSlot({ ...ctx, art, paint: face.paint, card: tokens.card, warnings }, box);
      face.add(ph.svg);
      // a corner laid over the photo's corner (art may leave it out: o.overPhoto)
      face.add(art.corner(CW, CH, 30, "tr", { ...face.paint, overPhoto: true }));
      face.stack([
        { t: "text", text: R.t("core.weddingOf"), style: "kicker" },
        { t: "space", h: 3 },
        { t: "couple", bride: c.bride, groom: c.groom, size: 10, ampSize: 9 },
        { t: "space", h: 3 },
        { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 24, face.paint) },
        { t: "space", h: 2.5 },
        { t: "text", text: c.date, style: "date" },
        { t: "space", h: 0.8 },
        { t: "text", text: venue, style: "body", maxLines: 2, w: 96 },
        ...guest,
      ], { top: box.y + box.h + 7, bottom: face.safe.y + face.safe.h });
      face.accents([{ x: 17, y: 158, size: 5.4 }, { x: 131, y: 168, size: 4.4 }], [box]);
      return face;
    }
    const face = makeFace(env, { w: CW, h: CH, stock, corners: { tl: 46, tr: 30, bl: 30, br: 42 }, warnings: [] });
    c.face = face;
    face.add(face.background());
    // the theme's emblem (tokens.emblem mm) above the first line, when it asks for one
    const emblem = tokens.emblem > 0 ? [{ t: "draw", h: tokens.emblem, draw: (cx, top) => art.motif(cx, top + tokens.emblem / 2, tokens.emblem, face.paint) }, { t: "space", h: 7 }] : [];
    face.stack([
      ...emblem,
      { t: "text", text: R.t("core.weddingOf"), style: "kicker", size: 3.3 },
      { t: "space", h: 6 },
      { t: "couple", bride: c.bride, groom: c.groom, stacked: true, size: 15, ampSize: 12, w: 104 },
      { t: "space", h: 6 },
      { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 26, face.paint) },
      { t: "space", h: 5 },
      { t: "text", text: c.date, style: "date", size: 4.8 },
      { t: "space", h: 1 },
      { t: "text", text: venue, style: "body", size: 3.9, maxLines: 2, w: 96 },
      ...guest,
    ], {});
    face.accents([{ x: 126, y: 70, size: 7 }, { x: 22, y: 128, size: 5 }, { x: 128, y: 136, size: 4.4 }, { x: 20, y: 64, size: 4.4 }]);
    return face;
  }

  function back(ctx, c) {
    const R = c.R;
    const project = c.project;
    const couple = project.couple || {};
    const stock = stockOf(tokens, ctx.options);
    const face = makeFace(env, { w: CW, h: CH, stock, corners: { tl: 26, tr: 26, bl: 18, br: 18 }, warnings: [] });
    c.face = face;
    face.add(face.background({ texture: textureOf(tokens, "backs") }));
    const ev = eventRows(project, R);
    const fams = families(project.families);
    const col = (e) => [
      { t: "text", text: e.label, style: "label", size: 2.9, over: { color: "label" } },
      { t: "space", h: 1 },
      ...(ev.sameDate ? [] : [{ t: "text", text: e.date, style: "small", size: 3.3, maxLines: 2 }]),
      { t: "text", text: e.time, style: "detail", size: 3.9 },
      ...(ev.sameVenue ? [] : [{ t: "text", text: e.venue, style: "small", size: 3.2, maxLines: 2 }]),
    ];
    const famRows = !fams.length ? [] : [
      { t: "space", h: 5 },
      { t: "text", text: R.t("core.families"), style: "label", size: 2.8 },
      { t: "space", h: 1.2 },
      ...(fams.length > 4
        ? [{ t: "cols", gap: 4, w: 116, cols: [fams.slice(0, Math.ceil(fams.length / 2)), fams.slice(Math.ceil(fams.length / 2))].map((l) => l.map((n) => ({ t: "text", text: n, style: "small", size: 3.1, maxLines: 2 }))) }]
        : fams.map((n) => ({ t: "text", text: n, style: "small", size: 3.2, w: 112 }))),
    ];
    const person = (p, which) => [
      { t: "text", text: fullName(p), style: "fullname", size: 5.6, maxLines: 2, w: 118 },
      { t: "space", h: 0.6 },
      { t: "text", text: parentsLine(p, which, R), style: "small", size: 3.3, maxLines: 2, w: 112 },
    ];
    face.stack([
      ...(R.bismillah ? [{ t: "text", text: R.t("core.bismillah"), style: "script", size: 5.2, over: { color: "script" } }, { t: "space", h: 1.5 }] : []),
      { t: "text", text: R.rel("core.opening"), style: R.islamic ? "greeting" : "body", size: 3.8 },
      { t: "space", h: 1.5 },
      { t: "text", text: R.rel("core.message"), style: "body", size: 3.6, maxLines: 3, w: 112 },
      { t: "space", h: 5 },
      ...person(couple.bride, 0),
      { t: "space", h: 1 },
      { t: "text", text: R.t("core.and"), style: "script", size: 6, over: { color: "script" } },
      { t: "space", h: 0.4 },
      ...person(couple.groom, 1),
      { t: "space", h: 4 },
      { t: "draw", h: 5, draw: (cx, top) => art.divider(cx, top + 2.5, 16, face.paint) },
      { t: "space", h: 3 },
      { t: "text", text: R.rel("core.when"), style: "body", size: 3.6 },
      { t: "space", h: 1.2 },
      ...(ev.sameDate ? [{ t: "text", text: c.date, style: "date", size: 4.6 }, { t: "space", h: 2.4 }] : [{ t: "space", h: 1 }]),
      ...(ev.rows.length ? [{ t: "cols", gap: 8, w: 112, rule: ev.rows.length > 1, cols: ev.rows.map(col) }] : []),
      { t: "space", h: 3.5 },
      ...(ev.venue ? [
        { t: "text", text: R.t("core.venue"), style: "small", size: 3.2 },
        { t: "text", text: ev.venue, style: "detail", size: 4.1, maxLines: 2, w: 112 },
        { t: "text", text: ev.address, style: "small", size: 3.2, maxLines: 2, w: 108 },
      ] : []),
      { t: "space", h: 4.5 },
      { t: "text", text: R.rel("core.closing"), style: "body", size: 3.5, maxLines: 3, w: 114 },
      ...(R.islamic ? [{ t: "space", h: 1.5 }, { t: "text", text: R.t("core.wassalam"), style: "greeting", size: 3.6 }] : []),
      ...famRows,
    ], {});
    return face;
  }

  function render(ctx) {
    const paper = PAPERS.find((p) => ctx.paper && p.id === ctx.paper.id) || PAPERS[0];
    const c = readCouple(ctx);
    const warnings = [];
    if (!c.iso) warnings.push("No event date yet: the cards print without a date");
    // a photo layout with "No photo" prints the classic front rather than an empty window
    const wanted = LAYOUTS.includes(ctx.options && ctx.options.layout) ? ctx.options.layout : "classic";
    const layout = ctx.options && ctx.options.photo === "none" ? "classic" : wanted;
    const opts = { ...(ctx.options || {}) };
    if (layout === "classic") opts.photo = "none";
    const fr = front({ ...ctx, options: opts }, c, layout, warnings);
    const bk = back({ ...ctx, options: opts }, c);
    const defs = art.defs(fr.paint);
    const lay = layoutFor(ctx.options, GRID(paper));
    const common = { PW: lay.PW, PH: lay.PH, cw: CW, ch: CH, cols: lay.cols, rows: lay.rows, edge: lay.edge, defs };
    const flip = flipOf(lay, "short");
    const pages = [
      sheet({ ...common, faces: Array(lay.per).fill(fr.svg()), label: `Fronts${turnedNote(lay)}` }),
      sheet({ ...common, faces: Array(lay.per).fill(bk.svg()), back: true, label: `Backs (print both sides, flipping on the ${flip} edge)${turnedNote(lay)}`, duplex: flip }),
    ];
    return { pages, warnings: warningsOf(warnings, fr, bk), layout: report({ w: CW, h: CH }, lay.per, { front: fr, back: bk }) };
  }

  return {
    id: "invitation",
    kind: "invitation",
    name: "Invitation",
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
