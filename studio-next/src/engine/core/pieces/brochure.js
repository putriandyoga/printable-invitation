// Pure ES module: usable from Node and the browser.
// Core brochure ("brosur"): an A4 landscape sheet printed on both sides and folded in three (a
// roll fold). Page 1, the outside, holds left to right the fold-in flap (the couple's photo and a
// quote), the back panel (thank you) and the cover; page 2, the inside, printed on the back
// flipping on the short edge, holds the couple with their families, the order of the day and the
// venue with its map and QR code.
//
// Fold: as in print practice the fold-in flap is 2 mm narrower than the other two panels, so it
// tucks in without buckling: the flap is 97 mm and the cover and back panels 100 mm (the spec's
// "three 99 x 210 mm panels" on the same 297 x 210 sheet). Fold marks sit at the folds of both pages.
import { makeFace } from "../layout.js";
import { photoOption, photoSlot } from "../photoSlot.js";
import { stockOption, stockOf, readCouple, report, warningsOf, ALL_EVENTS, LANGS } from "../common.js";
import { sheetSvg } from "../layout.js";
import { fullName, parentsLine, eventRows, families } from "../texts.js";
import { escHtml } from "../../text.js";
import { mix } from "../tokens.js";

const PW = 297;
const PH = 210;
const FLAP = 97; // the panel that folds in
const PANEL = 100; // the cover and the back
// x of each panel on its page; the inside mirrors the outside (short-edge flip)
export const PANELS = {
  outside: [{ id: "flap", x: 0, w: FLAP }, { id: "back", x: FLAP, w: PANEL }, { id: "cover", x: FLAP + PANEL, w: PANEL }],
  inside: [{ id: "couple", x: 0, w: PANEL }, { id: "rundown", x: PANEL, w: PANEL }, { id: "venue", x: 2 * PANEL, w: FLAP }],
};
const PAPERS = [{ id: "a4-landscape", w: PW, h: PH }];
const TEXT_KEYS = [
  "core.brochureKicker", "core.couple", "core.brochureTitle", "core.programme", "core.brochureNote", "core.venueTitle", "core.scanQr",
  "core.seeYou", "core.quote", "core.quotePlain", "core.quoteBy", "core.quoteByPlain", "core.brochureThanks", "core.thanks",
  "core.blessing", "core.blessingPlain", "core.withLove", "core.bismillah", "core.opening", "core.parents", "core.relation",
  "core.families", "core.akad", "core.resepsi", "core.time", "core.timeOpen", "core.timeRange", "core.amp",
];
const r2 = (n) => Math.round(n * 100) / 100;

// "09.00 | Kirab pengantin" -> ["09.00", "Kirab pengantin"]; a plain line has no time.
export function programmeOf(list) {
  return (list || []).map((row) => {
    if (Array.isArray(row)) return row.length > 1 ? [String(row[0] || "").trim(), String(row[1] || "").trim()] : ["", String(row[0] || "").trim()];
    const s = String(row || "");
    const i = s.indexOf("|");
    return i < 0 ? ["", s.trim()] : [s.slice(0, i).trim(), s.slice(i + 1).trim()];
  }).filter(([, title]) => title).slice(0, 8);
}

export default function brochure(env) {
  const { tokens, art } = env;
  const options = [stockOption(tokens), photoOption("Photo on the fold-in flap")];

  const faceOf = (ctx, w, corners) => makeFace(env, { w, h: PH, stock: stockOf(tokens, ctx.options), corners, warnings: [] });
  const imageIn = (ctx, file, x, y, w, h, o = {}) =>
    `<image href="${escHtml(typeof ctx.assetUrl === "function" ? ctx.assetUrl(file) : file)}" x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" preserveAspectRatio="xMidYMid meet"${o.cls ? ` data-image="${o.cls}"` : ""}/>`;

  /* ---------- outside ---------- */
  function cover(ctx, c) {
    const R = c.R;
    const face = faceOf(ctx, PANEL, { tl: 34, br: 34 });
    face.add(face.background());
    const venue = eventRows(c.project, R).venue;
    face.stack([
      { t: "draw", h: 24, draw: (cx, top) => art.monogram(cx, top + 12, 24, c.initials, face.paint) },
      { t: "space", h: 8 },
      { t: "text", text: R.t("core.brochureKicker"), style: "kicker", size: 3 },
      { t: "space", h: 4 },
      { t: "couple", bride: c.bride, groom: c.groom, stacked: true, size: 12.5, ampSize: 10, w: 74 },
      { t: "space", h: 5 },
      { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 18, face.paint) },
      { t: "space", h: 4 },
      { t: "text", text: c.date, style: "date", size: 4.4, maxLines: 2, w: 74 },
      { t: "space", h: 0.8 },
      { t: "text", text: venue, style: "small", size: 3.4, maxLines: 2, w: 70 },
    ], {});
    face.accents([{ x: 84, y: 60, size: 5.4 }, { x: 17, y: 148, size: 4.4 }]);
    return face;
  }

  function back(ctx, c) {
    const R = c.R;
    const face = faceOf(ctx, PANEL, { tr: 28, bl: 28 });
    face.add(face.background());
    face.stack([
      { t: "text", text: R.t("core.thanks"), style: "title", size: 12 },
      { t: "space", h: 5 },
      { t: "text", text: R.t("core.brochureThanks"), style: "body", size: 3.8, maxLines: 4, w: 70 },
      { t: "space", h: 3 },
      { t: "text", text: R.rel("core.blessing"), style: "small", size: 3.4, maxLines: 2, w: 70, over: { color: "muted" } },
      { t: "space", h: 7 },
      { t: "draw", h: 5, draw: (cx, top) => art.divider(cx, top + 2.5, 14, face.paint) },
      { t: "space", h: 4 },
      { t: "text", text: R.t("core.withLove"), style: "script", size: 5.2, over: { color: "script" } },
      { t: "space", h: 1 },
      { t: "couple", bride: c.bride, groom: c.groom, size: 5.2, ampSize: 5.4, w: 72 },
      { t: "space", h: 1.6 },
      { t: "text", text: c.dots, style: "label", size: 2.7 },
    ], {});
    face.accents([{ x: 18, y: 52, size: 5 }, { x: 82, y: 150, size: 4.4 }]);
    return face;
  }

  // The fold-in flap's outside: the photo (the first pre-wedding photo by default) and a quote;
  // with "No photo" the monogram and the quote alone.
  function flap(ctx, c, warnings) {
    const R = c.R;
    const quote = [
      { t: "text", text: R.rel("core.quote"), style: "body", size: 3.6, maxLines: 5, w: 70 },
      { t: "space", h: 1.8 },
      { t: "text", text: R.rel("core.quoteBy"), style: "label", size: 2.6, over: { color: "label" }, w: 70 },
    ];
    if (ctx.options.photo === "none") {
      const face = faceOf(ctx, FLAP, { tl: 30, br: 30 });
      face.add(face.background());
      face.stack([
        { t: "draw", h: 30, draw: (cx, top) => art.monogram(cx, top + 15, 30, c.initials, face.paint) },
        { t: "space", h: 9 },
        ...quote.map((q) => (q.t === "text" && q.style === "body" ? { ...q, size: 4.1, maxLines: 6 } : q)),
      ], {});
      face.accents([{ x: 80, y: 62, size: 5 }, { x: 17, y: 140, size: 4.4 }]);
      return face;
    }
    const face = faceOf(ctx, FLAP, { bl: 22, br: 22 });
    face.add(face.background());
    const box = { x: 14, y: 16, w: FLAP - 28, h: 112 };
    face.add(photoSlot({ ...ctx, art, paint: face.paint, card: tokens.card, warnings }, box).svg);
    face.stack(quote, { top: box.y + box.h + 7 });
    return face;
  }

  /* ---------- inside ---------- */
  function couple(ctx, c) {
    const R = c.R;
    const project = c.project;
    const cp = project.couple || {};
    const fams = families(project.families);
    const face = faceOf(ctx, PANEL, { tl: 24, tr: 24 });
    face.add(face.background());
    const person = (p, which) => [
      { t: "text", text: fullName(p), style: "fullname", size: 5.2, maxLines: 2, w: 76 },
      { t: "space", h: 0.8 },
      { t: "text", text: parentsLine(p, which, R), style: "small", size: 3.3, maxLines: 3, w: 74 },
    ];
    const famRows = !fams.length ? [] : [
      { t: "space", h: 8 },
      { t: "draw", h: 5, draw: (cx, top) => art.divider(cx, top + 2.5, 14, face.paint) },
      { t: "space", h: 4 },
      { t: "text", text: R.t("core.families"), style: "label", size: 2.8 },
      { t: "space", h: 1.6 },
      ...(fams.length > 7
        ? [{ t: "cols", gap: 4, w: 78, cols: [fams.slice(0, Math.ceil(fams.length / 2)), fams.slice(Math.ceil(fams.length / 2))].map((l) => l.map((n) => ({ t: "text", text: n, style: "small", size: 3, maxLines: 2 }))) }]
        : fams.map((n) => ({ t: "text", text: n, style: "small", size: 3.3, maxLines: 2, w: 78 }))),
    ];
    face.stack([
      ...(R.bismillah ? [{ t: "text", text: R.t("core.bismillah"), style: "script", size: 5, over: { color: "script" } }, { t: "space", h: 1.5 }] : []),
      ...(R.islamic ? [{ t: "text", text: R.t("core.opening"), style: "body", size: 3.4, maxLines: 2, w: 76, over: { italic: false, weight: 700 } }, { t: "space", h: 4 }] : []),
      { t: "text", text: R.t("core.couple"), style: "title", size: 9.5 },
      { t: "space", h: 6 },
      ...person(cp.bride, 0),
      { t: "space", h: 2.4 },
      { t: "text", text: R.t("core.amp"), style: "amp", size: 8 },
      { t: "space", h: 1.6 },
      ...person(cp.groom, 1),
      ...famRows,
    ], {});
    return face;
  }

  function rundown(ctx, c, warnings) {
    const R = c.R;
    const ev = eventRows(c.project, R);
    const face = faceOf(ctx, PANEL, { bl: 24, br: 24 });
    face.add(face.background());
    const prog = programmeOf(R.list("core.programme"));
    const own = (ctx.project && ctx.project.texts) || {};
    if (prog.length && !Object.prototype.hasOwnProperty.call(own, "core.programme")) {
      warnings.push("The brochure's programme still shows the sample: change it in the Texts tab");
    }
    const rows = [
      { t: "text", text: R.t("core.brochureTitle"), style: "title", size: 10.5, maxLines: 2, w: 76 },
      { t: "space", h: 1.5 },
      ...(ev.sameDate ? [{ t: "text", text: c.date, style: "date", size: 4.2, maxLines: 2, w: 76 }] : []),
      { t: "space", h: 4 },
      { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 20, face.paint) },
      { t: "space", h: 5 },
    ];
    ev.rows.forEach((e, i) => {
      if (i) rows.push({ t: "space", h: 3.5 }, { t: "draw", h: 5, draw: (cx, top) => art.motif(cx, top + 2.5, 5, face.paint) }, { t: "space", h: 3.5 });
      rows.push({ t: "text", text: e.label, style: "label", size: 3, over: { color: "label" } });
      rows.push({ t: "space", h: 1.2 });
      rows.push({ t: "text", text: e.time, style: "bigdate", size: 5.2, maxLines: 2, w: 76, over: { track: 0.02 } });
      if (!ev.sameDate) rows.push({ t: "text", text: e.date, style: "small", size: 3.3, maxLines: 2, w: 74 });
      if (!ev.sameVenue) rows.push({ t: "text", text: e.venue, style: "small", size: 3.3, maxLines: 2, w: 74 });
    });
    if (prog.length) {
      rows.push({ t: "space", h: 7 }, { t: "draw", h: 5, draw: (cx, top) => art.divider(cx, top + 2.5, 12, face.paint) }, { t: "space", h: 4 });
      prog.forEach(([time, title], i) => {
        if (i) rows.push({ t: "space", h: 2.6 });
        if (time) rows.push({ t: "text", text: time, style: "label", size: 2.7, over: { color: "label" } });
        rows.push({ t: "text", text: title, style: "detail", size: 3.8, maxLines: 2, w: 74, over: { weight: 600 } });
      });
    }
    rows.push({ t: "space", h: 7 }, { t: "text", text: R.t("core.brochureNote"), style: "small", size: 3.3, maxLines: 3, w: 70, over: { color: "muted" } });
    face.stack(rows, {});
    return face;
  }

  // The venue panel. With a map, a long venue or address (two venues, each with its own) can
  // crowd the panel: the map then gets smaller, step by step, before any line goes under 7 pt.
  // The venue panel, its map made smaller in steps until the text fits without a note. When no
  // step clears every note, the step with the fewest wins, and only if it has fewer than the
  // full-size map (notes the map's size cannot help keep the map at its size).
  function venue(ctx, c) {
    const base = venueAt(ctx, c, 1);
    if (!base.map || (base.fits && !base.face.notes.length)) return base;
    let best = base;
    for (const k of [0.85, 0.7, 0.55]) {
      const v = venueAt(ctx, c, k);
      if (v.fits && !v.face.notes.length) return v;
      if (v.face.notes.length < best.face.notes.length) best = v;
    }
    return best;
  }

  function venueAt(ctx, c, mapK) {
    const R = c.R;
    const project = c.project;
    const ev = eventRows(project, R);
    const face = faceOf(ctx, FLAP, { tr: 24, bl: 24 });
    face.add(face.background());
    // the map and QR of the resepsi, else of the first event that has them
    const list = (project.events || []).filter((e) => e && (e.type === "akad" || e.type === "resepsi"));
    const order = [...list.filter((e) => e.type === "resepsi"), ...list.filter((e) => e.type !== "resepsi")];
    const pick = (k) => {
      const e = order.find((x) => typeof x[k] === "string" && x[k].trim());
      return e ? e[k].trim() : "";
    };
    const map = pick("map");
    const qr = pick("qr");
    const tint = mix(face.tone.paper, face.tone.accent2, face.tone.dark ? 0.2 : 0.16);
    const places = ev.sameVenue
      ? [{ t: "text", text: ev.venue, style: "detail", size: 4.3, maxLines: 2, w: 74 }, { t: "space", h: 0.6 }, { t: "text", text: ev.address, style: "small", size: 3.3, maxLines: 3, w: 72 }]
      : ev.rows.filter((e) => e.venue).flatMap((e, i) => [
        ...(i ? [{ t: "space", h: 3.5 }] : []),
        { t: "text", text: e.label, style: "label", size: 2.8, over: { color: "label" } },
        { t: "space", h: 0.8 },
        { t: "text", text: e.venue, style: "detail", size: 4, maxLines: 2, w: 74 },
        { t: "text", text: e.address, style: "small", size: 3.2, maxLines: 3, w: 72 },
      ]);
    const MAP = { w: r2(70 * mapK), h: r2((map && qr ? 46 : 62) * mapK) };
    const QR = qr ? (map ? 28 : 36) : 0;
    const rows = [
      { t: "text", text: R.t("core.venueTitle"), style: "title", size: 9.5, maxLines: 2, w: 74 },
      { t: "space", h: 4 },
      ...places,
    ];
    if (map) {
      rows.push({ t: "space", h: 6 }, {
        t: "draw", h: MAP.h, draw: (cx, top, h, aw) => {
          const w = Math.min(MAP.w, aw);
          const x = cx - w / 2;
          return `<rect x="${r2(x)}" y="${r2(top)}" width="${r2(w)}" height="${r2(h)}" fill="${tint}"/>` + imageIn(ctx, map, x, top, w, h, { cls: "map" }) +
            art.photoFrame(x, top, w, h, { ...face.paint, shape: (a, b, cw, ch) => `M${r2(a)} ${r2(b)}H${r2(a + cw)}V${r2(b + ch)}H${r2(a)}Z` });
        },
      });
    }
    if (qr) {
      rows.push({ t: "space", h: map ? 5 : 7 }, {
        t: "draw", h: QR, draw: (cx, top) => {
          // a white square under the code, so it scans on a dark stock too
          const pad = 2;
          return `<rect x="${r2(cx - QR / 2)}" y="${r2(top)}" width="${QR}" height="${QR}" rx="1" fill="#FFFFFF" stroke="${face.tone.line}" stroke-width=".25"/>` +
            imageIn(ctx, qr, cx - QR / 2 + pad, top + pad, QR - 2 * pad, QR - 2 * pad, { cls: "qr" });
        },
      }, { t: "space", h: 2 }, { t: "text", text: R.t("core.scanQr"), style: "label", size: 2.6, w: 70 });
    }
    if (!map && !qr) {
      rows.push({ t: "space", h: 10 }, { t: "draw", h: 16, draw: (cx, top) => art.motif(cx, top + 8, 16, face.paint) }, { t: "space", h: 5 },
        { t: "text", text: R.t("core.seeYou"), style: "script", size: 6.4, over: { color: "script" } });
    }
    const { fits } = face.stack(rows, {});
    return { face, map, qr, fits };
  }

  // Short dashed ticks at the folds, on the sheet's top and bottom edges.
  const foldMarks = (xs, tone) =>
    `<g class="fold-marks"><path d="${xs.map((x) => `M${x} 0V4M${x} ${PH - 4}V${PH}`).join("")}" stroke="${tone.line}" stroke-width=".25" stroke-dasharray="1 .8" fill="none"/></g>`;

  function render(ctx) {
    const c = readCouple(ctx);
    const warnings = [];
    if (!c.iso) warnings.push("No event date yet: the brochure prints without a date");
    const opts = ctx.options || {};
    const cx = { ...ctx, options: opts };
    const faces = {
      flap: flap(cx, c, warnings),
      back: back(cx, c),
      cover: cover(cx, c),
      couple: couple(cx, c),
      rundown: rundown(cx, c, warnings),
    };
    const v = venue(cx, c);
    faces.venue = v.face;
    const tone = faces.cover.tone;
    const defs = art.defs(faces.cover.paint);
    const page = (side, label, extra) => {
      const cards = PANELS[side].map((p, i) => ({ i, x: p.x, y: 0, w: p.w, h: PH, svg: faces[p.id].svg() }));
      const folds = PANELS[side].slice(1).map((p) => p.x);
      return { w: PW, h: PH, svg: sheetSvg(PW, PH, defs, cards, foldMarks(folds, tone)), label, bleedColor: tone.paper, ...extra };
    };
    const pages = [
      page("outside", "Outside: fold-in flap, back and cover"),
      page("inside", "Inside (print on the back, flipping on the short edge)", { duplex: "short" }),
    ];
    const lay = report({ w: PW, h: PH }, 1, faces);
    lay.panels = PANELS;
    lay.images = { map: v.map, qr: v.qr };
    return { pages, warnings: warningsOf(warnings, ...Object.values(faces)), layout: lay };
  }

  return {
    id: "brochure",
    kind: "brochure",
    name: "Brochure",
    supports: { events: ALL_EVENTS, langs: LANGS },
    papers: PAPERS,
    defaultPaper: "a4-landscape",
    // one brochure fills the sheet, so it can take the studio bleed (the panels' paper colour)
    bleed: true,
    stocks: tokens.stocks.map((s) => s.id),
    options,
    textKeys: TEXT_KEYS,
    render,
  };
}
