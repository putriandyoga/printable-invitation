// Pure ES module: usable from Node and the browser.
// The core pieces' layout: one card face at a time. Layout decides the type hierarchy (TYPE) and
// the safe area; the theme's art draws the ornaments; the tokens give colour, fonts and shape.
//
//   const face = makeFace(env, { w, h, stock, corners: { tl: 30, br: 30 } });
//   face.add(face.background());          // paper, frame and corners
//   face.stack(rows, { top, bottom });    // text and ornaments, centred and fitted
//   face.svg()                            // the card's svg, in card mm
//
// Everything a text row prints is recorded in face.boxes ({ id, text, x, y, w, h, size, est }):
// est is the estimated width of the line, w the width it was allowed. Tests check est <= w.
import { escHtml } from "../text.js";
import { fitLines, fitText, textWidth, MIN_SIZE, TIGHT_LINE_FLOOR } from "./fitText.js";
import { fontOf, shapePath, toneFor } from "./tokens.js";
import { hashId } from "./photoSlot.js";

const r2 = (n) => Math.round(n * 100) / 100;
const attr = (s) => escHtml(String(s));

// The type hierarchy. font: a tokens.fonts role; size and lh in mm; track: letter spacing in em;
// color: a tone key (ink, names, accent, label, script, heading, accent2, muted); heading: a title,
// which shrinks to 75 % of its size to stay on one line before it wraps (fitLines' title option).
// On a crowded card the stack first shrinks every row, titles included: the 75 % is then of the
// reduced size (see "How titles fit" in src/themes/README.md).
// A theme can change any role in tokens.type (a row can mark itself with over: { heading: true }).
// The optical size (in points) of text printed size mm tall: what a role with opsz: true asks for.
export const opszOf = (size) => Math.round((size * 72) / 25.4 * 10) / 10;

export const TYPE = {
  kicker: { font: "sans", size: 3, weight: 700, caps: true, track: 0.2, color: "muted", lh: 1.3 },
  label: { font: "sans", size: 2.7, weight: 700, caps: true, track: 0.16, color: "muted", lh: 1.3 },
  names: { font: "display", size: 12, weight: 500, caps: true, track: 0.03, color: "names", lh: 1.12 },
  fullname: { font: "display", size: 5, weight: 600, caps: false, track: 0.01, color: "names", lh: 1.2 },
  amp: { font: "script", size: 9, weight: 700, color: "accent", lh: 1.05 },
  title: { font: "title", size: 12, weight: 700, color: "heading", lh: 1.1, heading: true },
  script: { font: "script", size: 6, weight: 600, color: "muted", lh: 1.2 },
  body: { font: "serif", size: 3.7, weight: 600, italic: true, color: "ink", lh: 1.34 },
  // the Islamic greeting and closing (Assalamu'alaikum ...): the body, upright and bold. base: the
  // role starts from the theme's own body, so only the weight and slant are the greeting's
  greeting: { base: "body", italic: false, weight: 700 },
  detail: { font: "serif", size: 3.9, weight: 700, color: "ink", lh: 1.28 },
  // the brochure's programme items and the menu's dishes: the theme's detail, at 600
  item: { base: "detail", weight: 600 },
  small: { font: "serif", size: 3.3, weight: 600, italic: true, color: "ink", lh: 1.28 },
  date: { font: "display", size: 4.6, weight: 700, color: "names", lh: 1.25 },
  bigdate: { font: "display", size: 8, weight: 500, track: 0.06, color: "names", lh: 1.2, nums: "lining-nums" },
  number: { font: "display", size: 44, weight: 500, color: "names", lh: 1, nums: "lining-nums" },
  // the save-the-date calendar: the month above it, the weekday letters, the day numbers and the
  // wedding day's number (calMark is drawn over calDay: a theme's calDay font carries over to it)
  calMonth: { font: "display", size: 4.6, weight: 500, italic: true, color: "names", lh: 1.3 },
  calWeekday: { font: "sans", size: 2.6, weight: 700, color: "muted", lh: 1.3 },
  calDay: { font: "serif", size: 3.4, weight: 600, color: "ink", lh: 1.3, nums: "lining-nums tabular-nums" },
  calMark: { weight: 700, color: "names" },
};

// A role with a base starts from that role as the theme sets it. The built-in base (TYPE) adds
// the role's own defaults on top; a base the theme gives (tokens.type.<role>.base) replaces them,
// so the role is the base role plus what the theme sets. A loop of bases is cut where it closes:
// that role then keeps its own defaults.
export function styleOf(tokens, role, over, seen = []) {
  const { base: builtIn, ...own } = TYPE[role] || TYPE.body;
  const { base: given, ...theme } = (tokens && tokens.type && tokens.type[role]) || {};
  const extra = { ...(over || {}) };
  delete extra.base;
  const base = given || builtIn;
  const ok = base && base !== role && !seen.includes(base);
  const from = ok ? styleOf(tokens, base, undefined, [...seen, role]) : {};
  return { ...from, ...(given && ok ? {} : own), ...theme, ...extra };
}

// face.stack: a row that a corner squeezes under PINCH of its size shrinks the stack, down to
// PINCH_K, and the smaller stack is kept when its smallest row gains PINCH_GAIN of its size and
// more than the rest lose.
const PINCH = 0.85;
const PINCH_K = 0.75;
const PINCH_GAIN = 0.05;
// face.stack short of room (or pinched by a corner): the couple's names (and their "&") give first.
// They shrink, only as far as the stack needs, down to this share of the size they would print at,
// before the stack's k shrinks any other row: a date or a title keeps its size until the names are
// at this floor.
export const NAMES_FLOOR = 0.75;

// Frame margin and inner padding of a card: the frame sits m mm in from the trim, text p mm inside it.
export function marginsFor(w, h) {
  const m = r2(Math.max(3.2, Math.min(8, Math.min(w, h) * 0.056)));
  const p = r2(Math.max(3, Math.min(6, Math.min(w, h) * 0.04)));
  return { m, p };
}

/**
 * A card face. env: { tokens, art, themeId }. o: { w, h, stock, corners: { tl|tr|bl|br: size },
 * frame: true, m, p, warnings }.
 */
export function makeFace(env, o) {
  const { tokens, art } = env;
  const w = o.w;
  const h = o.h;
  const tone = o.tone || toneFor(tokens, o.stock);
  const card = tokens.card;
  const { m: m0, p: p0 } = marginsFor(w, h);
  const m = o.m == null ? m0 : o.m;
  const p = o.p == null ? p0 : o.p;
  // the paint every art method gets as its last argument
  const paint = { ...tone, card, themeId: env.themeId, shape: (x, y, sw, sh) => shapePath(card, x, y, sw, sh) };
  const arch = card === "arch";
  const R = (w - 2 * m) / 2;
  const safe = { x: m + p, y: m + p + (arch ? r2(R * 0.22) : 0), w: r2(w - 2 * (m + p)), h: r2(h - 2 * (m + p) - (arch ? R * 0.22 : 0)) };
  const corners = o.corners || {};
  const GAP = 1.5;
  const keepOut = [];
  for (const [c, asked] of Object.entries(corners)) {
    if (!asked) continue;
    // a theme whose ornament has a size of its own says how much of the corner it really takes
    const size = art.cornerSize ? r2(art.cornerSize(w, h, asked, c)) : asked;
    if (!size) continue;
    const x = c === "tr" || c === "br" ? w - size : 0;
    const y = c === "bl" || c === "br" ? h - size : 0;
    keepOut.push({ x, y, w: size, h: size, corner: c });
  }
  const boxes = [];
  const parts = [];
  const notes = o.warnings || [];
  const face = { w, h, tone, paint, safe, keepOut, boxes, m, p, card, notes, tokens };

  // The widest centred line (about cx) that keeps clear of the corners and the card shape in the band y0..y1.
  face.widthAt = (y0, y1, cx = w / 2, limit) => {
    let half = Math.min(cx - safe.x, safe.x + safe.w - cx);
    for (const k of keepOut) {
      if (y1 <= k.y || y0 >= k.y + k.h) continue;
      if (k.x + k.w <= cx) half = Math.min(half, cx - (k.x + k.w) - GAP);
      else if (k.x >= cx) half = Math.min(half, k.x - cx - GAP);
      else half = 0;
    }
    for (const k of face.extraKeepOut || []) {
      if (y1 <= k.y || y0 >= k.y + k.h) continue;
      if (k.x + k.w <= cx) half = Math.min(half, cx - (k.x + k.w) - GAP);
      else if (k.x >= cx) half = Math.min(half, k.x - cx - GAP);
    }
    if (arch) {
      const cy = m + R;
      if (y0 < cy) {
        const dy = cy - y0;
        const chord = dy >= R ? 0 : Math.sqrt(R * R - dy * dy);
        half = Math.min(half, chord - p);
      }
    }
    const out = Math.max(0, 2 * half);
    return limit ? Math.min(limit, out) : out;
  };

  face.add = (s) => {
    if (s) parts.push(s);
    return face;
  };
  // The stock colour over the whole card, the frame and the corner ornaments. pattern: the
  // theme's pattern over the whole card at that opacity; texture: the pattern inside the frame only.
  // Without a frame the corners get the paint with framed: false (art drawn off the frame can drop out).
  face.background = ({ frame = true, pattern = 0, texture = 0 } = {}) => {
    let s = `<rect width="${w}" height="${h}" fill="${tone.paper}"/>`;
    if (pattern && art.pattern) s += art.pattern(0, 0, w, h, pattern, paint);
    if (texture && art.pattern) {
      const d = shapePath(card, m, m, w - 2 * m, h - 2 * m);
      const id = `${env.themeId || "theme"}-tex-${hashId(d)}`;
      s += `<clipPath id="${id}"><path d="${d}"/></clipPath>` +
        `<g clip-path="url(#${id})">${art.pattern(m, m, r2(w - 2 * m), r2(h - 2 * m), texture, paint)}</g>`;
    }
    if (frame && art.frame) s += art.frame(w, h, m, paint);
    const cornerPaint = frame ? paint : { ...paint, framed: false };
    for (const k of keepOut) s += art.corner ? art.corner(w, h, k.w, k.corner, cornerPaint) : "";
    return s;
  };

  /* ---------- text ---------- */
  const fontAttrs = (st, size) =>
    `font-family="${attr(fontOf(tokens, st.font))}" font-size="${r2(size)}"` +
    (st.weight && st.weight !== 400 ? ` font-weight="${st.weight}"` : "") +
    (st.italic ? ' font-style="italic"' : "") +
    (st.track ? ` letter-spacing="${r2(st.track * size)}"` : "") +
    styleAttr(st, size);
  // lining figures for numbers that line up (calendars, dates, table numbers); serif fonts default to
  // old-style. opsz: the font's optical size set to the printed size in points. Chromium's automatic
  // optical size follows the svg's units (millimetres), so a 12 mm name (34 pt) would print with
  // the shapes of 12 pt text; a font with no optical size axis ignores it.
  const styleAttr = (st, size) => {
    const css = [st.nums && `font-variant-numeric:${attr(st.nums)}`, st.opsz && `font-variation-settings:'opsz' ${opszOf(size)}`].filter(Boolean);
    return css.length ? ` style="${css.join(";")}"` : "";
  };
  const colorOf = (st) => tone[st.color] || tone.ink;
  // the letter spacing a line prints after its last letter (fontAttrs' letter-spacing)
  const trail = (st, size) => (st.track ? r2(st.track * size) : 0);
  const metricsOf = (st, size) => ({ size, font: st.font, caps: !!st.caps, track: st.track || 0, metrics: tokens.metrics, italic: !!st.italic, weight: st.weight, nums: st.nums });
  const show = (s, st) => (st.caps ? String(s).toLocaleUpperCase("id") : String(s));
  // baseline of a line whose box starts at top, lh tall
  const baseline = (top, lh, size, st) => top + lh / 2 + size * (st.font === "script" || st.font === "title" ? 0.3 : 0.34);

  face.line = (id, text, cx, top, maxW, st, size, lh, anchor = "middle") => {
    const s = show(text, st);
    const est = textWidth(s, metricsOf(st, size));
    const x = anchor === "start" ? cx : anchor === "end" ? cx - maxW : cx - maxW / 2;
    boxes.push({ id, text: s, x: r2(x), y: r2(top), w: r2(maxW), h: r2(lh), size: r2(size), est: r2(est) });
    // Chromium adds the letter spacing after the last letter too and lines the text up with it: the
    // anchor moves right by half of it (all of it for "end"), so the letters sit where they should
    const ls = trail(st, size);
    const ax = anchor === "middle" ? cx + ls / 2 : anchor === "end" ? cx + ls : cx;
    return `<text x="${r2(ax)}" y="${r2(baseline(top, lh, size, st))}" text-anchor="${anchor}" ${fontAttrs(st, size)} fill="${colorOf(st)}" data-maxw="${r2(maxW)}">${escHtml(s)}</text>`;
  };

  /**
   * One line of text fitted to maxW (smaller when it is too long, never under 7 pt unless it
   * can't fit any other way, then with a note). x is the centre, or the left (anchor "start") or
   * right ("end") edge. Returns { svg, size, lh, est } and records the box like face.line.
   */
  face.fitLine = (id, text, x, top, maxW, role, fo = {}) => {
    const st = styleOf(tokens, role, fo.over);
    const base = fo.size || st.size;
    const s = show(text, st);
    if (!s.trim()) return { svg: "", size: base, lh: 0, est: 0 };
    const min = fo.min || st.min || MIN_SIZE;
    let size = fitText(s, maxW, { ...metricsOf(st, base), size: base, min });
    if (textWidth(s, metricsOf(st, size)) > maxW + 0.01) {
      size = fitText(s, maxW, { ...metricsOf(st, base), size: base, force: true });
      notes.push(`"${String(text).slice(0, 40)}" is too long and prints smaller than 7 pt`);
    }
    const lh = fo.lh || size * (st.lh || 1.25);
    const svg = face.line(id, text, x, top, maxW, st, size, lh, fo.anchor || "middle");
    return { svg, size, lh, est: textWidth(s, metricsOf(st, size)) };
  };

  /* ---------- the stack ---------- */
  // Rows, top to bottom:
  //   { t: "text", text, style, size?, maxLines?, w?, id? }   a line or a wrapped block (empty text: no row)
  //   { t: "couple", bride, groom, style?, amp?, stacked?, w? } names with a script "&", on one line or stacked
  //   { t: "space", h }                                         shrinks first when room is short
  //   { t: "draw", h, w?, draw(cx, top, h, availW) }            ornaments, photos, a calendar...
  //   { t: "cols", cols: [rows[]], gap?, w?, rule? }            side-by-side columns (akad | resepsi)
  let tight = false;
  // snug: the stack prints each role at its lhTight (when the theme sets one) in place of its lh.
  // A theme's looser leading is for a stack with room to spare: one that is short of room or
  // pinched is laid out again with the snug leading, so the extra room never makes a row smaller.
  let snug = false;
  const lhOf = (st) => (snug && st.lhTight != null ? st.lhTight : st.lh);
  // the share of their size the couple's names print at (kn): the couple rows' names, and the rows
  // in the names role (the banner sets them one by one). A stack short of room takes it down to
  // NAMES_FLOOR before its k shrinks the other rows. Their "&" is not in it: like a date or a
  // title, it shrinks only with the stack.
  let kn = 1;
  const isNames = (row) => row.t === "couple" || (row.t === "text" && (row.style === "names" || row.names === true));
  // a fitted name size at kn (never under 7 pt for it, nor over what the width allows)
  const namesAt = (fitted) => (kn < 1 ? r2(Math.max(Math.min(fitted, MIN_SIZE), fitted * kn)) : fitted);
  const measureText = (row, availW, k) => {
    const st = styleOf(tokens, row.style, row.over);
    const base = (row.size || st.size) * k;
    const size = Math.max(Math.min(row.size || st.size, row.min || st.min || MIN_SIZE), base);
    const maxW = Math.min(availW, row.w || availW);
    const text = show(row.text, st);
    // in a stack short of room, a line that would wrap keeps to one line further down (tight)
    const shrink = row.shrink != null ? row.shrink : tight && !st.heading ? TIGHT_LINE_FLOOR : undefined;
    const lineOpts = { min: row.min || st.min || MIN_SIZE, maxLines: row.maxLines || 1, shrink, title: !!st.heading };
    let fit = fitLines(text, maxW, { ...metricsOf(st, size), ...lineOpts });
    if (isNames(row) && kn < 1) {
      const s = namesAt(fit.size);
      if (s < fit.size) fit = fitLines(text, maxW, { ...metricsOf(st, s), ...lineOpts, min: s });
    }
    const lh = fit.size * (lhOf(st) || 1.25);
    // tail: room below the last line, in em (a script whose descenders run deep); 0 by default
    return { st, lines: fit.lines, size: fit.size, lh, h: fit.lines.length * lh + (st.tail || 0) * fit.size, maxW, small: fit.small };
  };
  const measureCouple = (row, availW, k) => {
    const st = styleOf(tokens, row.style || "names", row.over);
    const ast = styleOf(tokens, row.ampStyle || "amp", row.ampOver);
    const size = Math.max(MIN_SIZE, (row.size || st.size) * k);
    const asize = Math.max(MIN_SIZE, (row.ampSize || ast.size) * k);
    const maxW = Math.min(availW, row.w || availW);
    const amp = row.amp || "&";
    const b = show(row.bride, st);
    const g = show(row.groom, st);
    const mt = metricsOf(st, size);
    // on one row the names print at kn of their size, as the "&" does
    const s1 = namesAt(size);
    const one = textWidth(b + "  " + g, metricsOf(st, s1)) + textWidth(amp, metricsOf(ast, asize));
    if (!row.stacked && b && g && one <= maxW) {
      return { kind: "one", st, ast, size: s1, asize, maxW, lh: Math.max(s1 * lhOf(st), asize * lhOf(ast)), h: Math.max(s1 * lhOf(st), asize * lhOf(ast)), b, g, amp, est: one };
    }
    // stacked: bride, "&", groom; a long name wraps onto two lines
    const nl = row.nameLines || 2;
    const shrink = tight ? TIGHT_LINE_FLOOR : undefined;
    const nb = fitLines(b, maxW, { ...mt, maxLines: nl, min: Math.max(MIN_SIZE, size * 0.45), shrink });
    const ng = fitLines(g, maxW, { ...mt, maxLines: nl, min: Math.max(MIN_SIZE, size * 0.45), shrink });
    const s = namesAt(Math.min(nb.size, ng.size));
    const nb2 = nb.size === s ? nb : fitLines(b, maxW, { ...metricsOf(st, s), maxLines: nl, min: s, shrink });
    const ng2 = ng.size === s ? ng : fitLines(g, maxW, { ...metricsOf(st, s), maxLines: nl, min: s, shrink });
    const lh = s * lhOf(st);
    const alh = asize * lhOf(ast) * (row.ampGap || 1);
    const lines = [...nb2.lines.map((l) => ["n", l]), ...(b && g ? [["a", amp]] : []), ...ng2.lines.map((l) => ["n", l])];
    const h = lines.reduce((acc, [t]) => acc + (t === "a" ? alh : lh), 0);
    return { kind: "stack", st, ast, size: s, asize, lh, alh, maxW, lines, h, small: nb.small || ng.small };
  };

  function measure(rows, avail, k, gk) {
    return rows.map((row, i) => {
      const a = avail(i);
      if (row.t === "space") return { h: row.h * gk };
      if (row.t === "draw") return { h: row.h };
      if (row.t === "text") return measureText(row, a, k);
      if (row.t === "couple") return measureCouple(row, a, k);
      if (row.t === "cols") {
        const n = row.cols.length;
        const gap = row.gap == null ? 6 : row.gap;
        const cw = n > 1 ? (Math.min(a, row.w || a) - gap * (n - 1)) / n : Math.min(a, row.w || a);
        const cols = row.cols.map((col) => {
          const ms = measure(col, () => cw, k, gk);
          return { ms, h: ms.reduce((acc, x) => acc + x.h, 0) };
        });
        return { cw, gap, cols, h: Math.max(0, ...cols.map((c) => c.h)) };
      }
      return { h: 0 };
    });
  }

  function emit(rows, ms, top, cx, idp) {
    let y = top;
    let s = "";
    rows.forEach((row, i) => {
      const mz = ms[i];
      const id = row.id || `${idp}${i}`;
      if (row.t === "text") {
        mz.lines.forEach((l, j) => {
          s += face.line(mz.lines.length > 1 ? `${id}.${j}` : id, l, cx, y + j * mz.lh, mz.maxW, mz.st, mz.size, mz.lh);
        });
        if (mz.small) notes.push(`"${String(row.text).slice(0, 40)}" is too long and prints smaller than 7 pt`);
      } else if (row.t === "couple") {
        if (mz.kind === "one") {
          const amp = `<tspan ${fontAttrs(mz.ast, mz.asize)} fill="${colorOf(mz.ast)}">${escHtml(mz.amp)}</tspan>`;
          const bl = baseline(y, mz.lh, mz.size, mz.st);
          boxes.push({ id, text: `${mz.b} ${mz.amp} ${mz.g}`, x: r2(cx - mz.maxW / 2), y: r2(y), w: r2(mz.maxW), h: r2(mz.lh), size: r2(mz.size), est: r2(mz.est) });
          // centred on its letters: the groom's name ends the line, with its spacing after it
          s += `<text x="${r2(cx + trail(mz.st, mz.size) / 2)}" y="${r2(bl)}" text-anchor="middle" ${fontAttrs(mz.st, mz.size)} fill="${colorOf(mz.st)}" data-maxw="${r2(mz.maxW)}">${escHtml(mz.b)} ${amp} ${escHtml(mz.g)}</text>`;
        } else {
          let yy = y;
          mz.lines.forEach(([t, l], j) => {
            if (t === "a") {
              s += face.line(`${id}.amp`, l, cx, yy, mz.maxW, mz.ast, mz.asize, mz.alh);
              yy += mz.alh;
            } else {
              s += face.line(`${id}.${j}`, l, cx, yy, mz.maxW, mz.st, mz.size, mz.lh);
              yy += mz.lh;
            }
          });
          if (mz.small) notes.push("A name is too long and prints smaller than 7 pt");
        }
      } else if (row.t === "draw") {
        s += row.draw(cx, y, row.h, avail1(y, y + row.h, cx)) || "";
      } else if (row.t === "cols") {
        const n = mz.cols.length;
        const total = n * mz.cw + (n - 1) * mz.gap;
        mz.cols.forEach((c, j) => {
          const ccx = cx - total / 2 + mz.cw / 2 + j * (mz.cw + mz.gap);
          const ctop = y + (mz.h - c.h) / 2;
          s += emit(row.cols[j], c.ms, ctop, ccx, `${id}.${j}.`);
          if (row.rule && j > 0) {
            const x = r2(ccx - mz.cw / 2 - mz.gap / 2);
            s += `<path d="M${x} ${r2(y + 1)}V${r2(y + mz.h - 1)}" stroke="${tone.line}" stroke-width=".3" fill="none"/>`;
          }
        });
      }
      y += mz.h;
    });
    return s;
  }
  const avail1 = (y0, y1, cx) => face.widthAt(y0, y1, cx);

  /**
   * Lays rows out between top and bottom (default the safe area), centred (align "center"), from
   * the top ("top") or to the bottom ("bottom"). When they don't fit, lines keep to one line a
   * little further, spaces shrink to 45 %, the couple's names and their "&" give what is still
   * short (down to NAMES_FLOOR), then every text shrinks step by step (never under 7 pt unless a
   * line can't fit otherwise). Dates and titles keep their size until the names are at that floor.
   * Returns { top, bottom, h, fits }.
   */
  face.stack = (rowsIn, so = {}) => {
    snug = false;
    let run = stackOnce(rowsIn, so);
    // with a role that sets lhTight, the stack is laid out at the snug leading too, and keeps the
    // looser one only if no row prints smaller with it (it had to give, or a row moved into a
    // narrower band of the frame or a corner)
    if (run.rows.some((row) => hasTight(row))) {
      snug = true;
      const tightRun = stackOnce(rowsIn, so);
      snug = false;
      if (run.gave || smallerThan(run.ms, tightRun.ms)) run = tightRun;
    }
    const { rows, ms, ys, total, cx } = run;
    const fits = total <= run.room + 0.01;
    if (!fits) notes.push("Some text doesn't fit on the card and prints smaller");
    const start = ys.length ? ys[0][0] : run.top;
    parts.push(emit(rows, ms, start, cx, so.id || "r"));
    return { top: start, bottom: start + total, h: total, fits };
  };
  // whether any text in measured rows a prints smaller than in b (the same rows)
  const smallerThan = (a, b) => a.some((x, i) => {
    const y = b[i];
    if (!x || !y) return false;
    if (x.cols && y.cols) return x.cols.some((c, j) => smallerThan(c.ms, y.cols[j].ms));
    return x.size != null && y.size != null && (x.size < y.size - 0.005 || (x.asize != null && x.asize < y.asize - 0.005));
  });
  // a row whose role (or its "&") sets lhTight
  const hasTight = (row) => {
    if (row.t === "text") return styleOf(tokens, row.style, row.over).lhTight != null;
    if (row.t === "couple") return styleOf(tokens, row.style || "names", row.over).lhTight != null || styleOf(tokens, row.ampStyle || "amp", row.ampOver).lhTight != null;
    if (row.t === "cols") return row.cols.some((c) => c.some(hasTight));
    return false;
  };
  const stackOnce = (rowsIn, so) => {
    const rows = rowsIn.filter((row) => row && !(row.t === "text" && !String(row.text || "").trim()) &&
      !(row.t === "couple" && !String(row.bride || "").trim() && !String(row.groom || "").trim()));
    // drop spaces at the ends and doubled spaces left by rows that had nothing to print
    while (rows.length && rows[0].t === "space") rows.shift();
    while (rows.length && rows[rows.length - 1].t === "space") rows.pop();
    for (let i = rows.length - 1; i > 0; i--) if (rows[i].t === "space" && rows[i - 1].t === "space") rows.splice(i, 1);
    const top = so.top == null ? safe.y : so.top;
    const bottom = so.bottom == null ? safe.y + safe.h : so.bottom;
    const cx = so.cx == null ? w / 2 : so.cx;
    const limit = so.w;
    const room = bottom - top;
    let k = 1;
    let gk = 1;
    let ys = null;
    let ms = null;
    tight = false;
    kn = 1;
    const place = (list) => {
      const total = list.reduce((a, x) => a + x.h, 0);
      const start = so.align === "top" ? top : so.align === "bottom" ? bottom - total : top + (room - total) / 2;
      const out = [];
      let y = Math.max(top, start);
      for (const x of list) {
        out.push([y, y + x.h]);
        y += x.h;
      }
      return { total, out };
    };
    const widthFor = (prev) => (i) => {
      const a = prev ? avail1(prev[i][0], prev[i][1], cx) : avail1(top + room * 0.35, top + room * 0.65, cx);
      return limit ? Math.min(limit, a) : a;
    };
    // A row is pinched when a corner narrows its band so much that it prints under PINCH of the
    // size it has in the open middle of the area. The stack then shrinks as when it is too tall
    // (down to PINCH_K), which can pull the rows away from the corners, and keeps whichever of the
    // placements it tried gives its smallest row the most of its open size (by PINCH_GAIN at least,
    // and by more than the stack shrank, else the first): a banner's names no longer collapse to a
    // third of their size beside its large corners, and a row that shrinking frees little (a
    // script line in a corner's band) does not shrink the rest for it.
    const textRows = rows.map((row, i) => (row.t === "text" || row.t === "couple" ? i : -1)).filter((i) => i >= 0);
    const measureRow = (row, a, kk) => (row.t === "text" ? measureText(row, a, kk) : measureCouple(row, a, kk));
    // the height of the names that can still give (above 7 pt), and the step that takes kn down by
    // the share of it the stack is short (short: mm; none, for a pinched stack: 0.05), never under NAMES_FLOOR
    const namesH = () => textRows.reduce((a, i) => {
      if (!isNames(rows[i]) || ms[i].size <= MIN_SIZE + 0.01) return a;
      return a + (ms[i].kind === "stack" ? ms[i].lines.filter(([t]) => t === "n").length * ms[i].lh : ms[i].h);
    }, 0);
    // the names' lowest share: NAMES_FLOOR, and never so low that a name prints smaller than a line
    // the piece sets smaller than the names (a date or a kicker does not outgrow the names)
    // (the names measured at their full share in the open middle of the area, as a corner's band
    // can pinch them smaller than they would print once they give)
    const namesFloor = () => {
      const at = widthFor(null);
      const was = kn;
      kn = 1;
      const names = textRows.filter((i) => isNames(rows[i])).map((i) => measureRow(rows[i], at(i), k).size);
      kn = was;
      // the lines set smaller than the names (a date, a kicker; not a title or a table's number)
      const own = (i) => rows[i].size || ms[i].st.size;
      const nameSize = Math.min(...textRows.filter((i) => isNames(rows[i])).map((i) => (rows[i].t === "couple" ? rows[i].size || styleOf(tokens, rows[i].style || "names").size : own(i))));
      const other = Math.max(0, ...textRows.filter((i) => !isNames(rows[i]) && !ms[i].st.heading && own(i) < nameSize).map((i) => ms[i].size));
      return names.length && other ? Math.max(NAMES_FLOOR, other / Math.min(...names)) : NAMES_FLOOR;
    };
    const giveNames = (short) => {
      const hn = namesH();
      const floor = namesFloor();
      // pinched names can sit at 7 pt in a corner's band and still gain in the open: they give too
      if (kn <= floor + 0.001 || (short == null ? !textRows.some((i) => isNames(rows[i])) : hn < 0.01)) return false;
      const want = short == null ? kn - 0.05 : Math.floor(kn * (1 - short / hn) * 200) / 200;
      kn = Math.round(Math.max(floor, Math.min(kn - 0.005, want)) * 1000) / 1000;
      return true;
    };
    let open = null;
    let full = null;
    const pinched = (prev) => {
      if (!prev || k <= PINCH_K) return false;
      const at = widthFor(prev);
      return textRows.some((i) => {
        const row = rows[i];
        const lim = (a) => Math.min(a, row.w || a);
        if (lim(at(i)) >= lim(open(i)) - 0.5) return false;
        return ms[i].size < PINCH * measureRow(row, open(i), k).size;
      });
    };
    // the share of its open, full size each row prints at, and the smallest row
    const shares = () => rows.map((row, i) => (textRows.includes(i) ? Math.min(1, ms[i].size / full[i]) : 1));
    const worstOf = (sh) => sh.reduce((w, v, i) => (v < sh[w] ? i : w), 0);
    const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Math.abs(v[0] - b[i][0]) < 0.05 && Math.abs(v[1] - b[i][1]) < 0.05);
    let total = 0;
    let best = null;
    // the names' share known not to fit (knBad), while they look for a bigger one than fits
    let knBad = 0;
    // the last placement that fitted while the names look for a bigger share: kept whole, as the
    // widths a taller placement gives can make that share no longer fit if measured again
    let fitAt = null;
    // the placements since k or gk last changed, and, once one comes round again, the band each
    // row has covered in any of them
    let seen = [];
    let cycle = null;
    const union = (a, b) => a.map((v, i) => [Math.min(v[0], b[i][0]), Math.max(v[1], b[i][1])]);
    // at most 60 passes: the deepest stacks seen (a thank-you with very long names and no photo)
    // settle within about 45
    for (let iter = 0; iter < 60; iter++) {
      // widths from the previous placement (the first pass assumes the middle of the area); when
      // placements take turns (a row that wraps in one and not in the next), from the bands of all
      // of them, so the stack settles on the narrower widths
      const prev = cycle || ys;
      ms = measure(rows, widthFor(prev), k, gk);
      const pl = place(ms);
      total = pl.total;
      let stable = same(pl.out, ys);
      if (!stable && !cycle && seen.some((v) => same(v, pl.out))) cycle = seen.reduce(union);
      else if (cycle) {
        // settled once the bands stop growing
        const grown = union(cycle, pl.out);
        stable = same(grown, cycle);
        cycle = grown;
      }
      ys = pl.out;
      seen.push(ys);
      let at = prev;
      if (total > room + 0.01 && fitAt) {
        // a share between one that fits and one that did not: too big, so back to the placement
        // that fitted, as it was (measured again, a taller placement's widths could make it not
        // fit), and on to the share halfway between, while that gap is worth it
        knBad = kn;
        ({ ms, ys, total, at } = fitAt);
        kn = fitAt.kn;
        if (knBad - kn > 0.01) {
          kn = Math.round(((kn + knBad) / 2) * 1000) / 1000;
          seen = [];
          cycle = null;
          continue;
        }
        fitAt = null;
        stable = true;
      } else if (total > room + 0.01) {
        // short of room: first its lines keep to one line down to TIGHT_LINE_FLOOR, then its spaces
        // shrink, then the names give what the stack is short (down to NAMES_FLOOR), then all of it shrinks
        if (!tight) tight = true;
        else if (gk > 0.46) gk = r2(gk - 0.11);
        else if (kn > namesFloor() + 0.001 && namesH() > 0.01) {
          knBad = kn;
          giveNames(total - room);
        } else if (k > 0.35) {
          // every row a step smaller: the names may then take back the room that step leaves
          k = r2(k * 0.95);
          knBad = 1;
        }
        else break;
        seen = [];
        cycle = null;
        continue;
      }
      if (!stable) continue;
      // the names gave and the stack fits: names that dropped a line can leave room, so they take
      // back what the stack does not need (halving the gap between a share that fits and one that does not)
      if (knBad - kn > 0.01) {
        fitAt = { kn, ms, ys: pl.out, total, at };
        kn = Math.round(((kn + knBad) / 2) * 1000) / 1000;
        seen = [];
        cycle = null;
        continue;
      }
      fitAt = null;
      if (!open) {
        open = widthFor(null);
        const was = kn;
        kn = 1;
        full = rows.map((row, i) => (textRows.includes(i) ? measureRow(row, open(i), 1).size : 1));
        kn = was;
      }
      const sh = shares();
      // a smaller stack wins only if the best one's smallest row gains PINCH_GAIN of its size, more
      // than the stack shrank and than any other row lost, and no row ends up smaller than that one was
      const gain = best ? sh[best.worst] - best.sh[best.worst] : 0;
      const cost = best ? Math.max(best.k - k, ...sh.map((v, i) => (i === best.worst ? 0 : best.sh[i] - v))) : 0;
      if (!best || (gain > PINCH_GAIN && gain > cost && sh[worstOf(sh)] >= best.sh[best.worst])) best = { sh, worst: worstOf(sh), k, ms, ys, total };
      if (!pinched(at)) break;
      // pinched: the same order as when short of room (spaces, the names, then every row); the
      // names do not then take back what they gave (that is for a stack short of room)
      knBad = 0;
      if (gk > 0.46) gk = r2(gk - 0.11);
      else if (!giveNames()) k = r2(k * 0.95);
      seen = [];
      cycle = null;
    }
    // never left short of room while a placement that fitted is known (the pass cap)
    if (total > room + 0.01 && fitAt) ({ ms, ys, total } = fitAt);
    // a shrink that freed no pinched row: back to the best placement found
    if (best && best.ms !== ms) ({ ms, ys, total } = best);
    // gave: any step was taken (lines kept tight, spaces, the names or every row shrank)
    const gave = tight || gk < 1 || kn < 1 || k < 1;
    return { rows, ms, ys, total, cx, top, room, gave };
  };

  /* ---------- accents ---------- */
  // Small accents (art.accent) in free spots: kept off text, corners and anything in `avoid`.
  face.accents = (spots, avoid = []) => {
    if (typeof art.accent !== "function") return face;
    let n = 0;
    for (const sp of spots) {
      const half = sp.size / 2 + 1.2;
      const hit = (b) => sp.x + half > b.x && sp.x - half < b.x + b.w && sp.y + half > b.y && sp.y - half < b.y + b.h;
      const textHit = boxes.some((b) => hit({ x: b.x + (b.w - b.est) / 2, y: b.y, w: b.est, h: b.h }));
      if (textHit || keepOut.some(hit) || avoid.some(hit)) continue;
      if (sp.x - half < m + 1 || sp.x + half > w - m - 1 || sp.y - half < m + 1 || sp.y + half > h - m - 1) continue;
      parts.push(art.accent(sp.x, sp.y, sp.size, n++, paint));
    }
    return face;
  };

  face.svg = () => parts.join("");
  return face;
}

/* ---------- sheets ---------- */
/**
 * Positions of cols x rows cards of cw x ch, centred on a PW x PH sheet with no gap between them.
 * back: true mirrors the columns, so a card's back lands behind its front when the sheet is turned
 * over on its long side (portrait) or its short side (landscape).
 */
export function grid(PW, PH, cw, ch, cols, rows, { back = false } = {}) {
  const x0 = r2((PW - cols * cw) / 2);
  const y0 = r2((PH - rows * ch) / 2);
  const out = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const col = back ? cols - 1 - i : i;
      out.push({ x: r2(x0 + col * cw), y: r2(y0 + j * ch), i: j * cols + i });
    }
  }
  return out;
}

// Crop marks for a grid of cards: in the sheet margin where there is room, else short ticks on the
// inner cut lines at the sheet edge (they fall on the cut). edge: how far in from the paper's edge
// the marks may start (the home-printer margin: a printer cannot reach the strip outside it).
// Where a full mark has less than 1 mm inside that margin (the menu's turned sheet keeps only 1 mm
// beside its cards), a shorter mark sits closer to the card instead: it starts MARK_REACH from the
// paper's edge, which most home printers still print, and stops half a millimetre short of the cut.
// Only when even that leaves under 1.5 mm is the mark left out.
export const MARK_REACH = 3.5;
export function cutMarks(PW, PH, cw, ch, cols, rows, edge = 0) {
  const x0 = (PW - cols * cw) / 2;
  const y0 = (PH - rows * ch) / 2;
  const xs = [];
  const ys = [];
  for (let i = 0; i <= cols; i++) xs.push(r2(x0 + i * cw));
  for (let j = 0; j <= rows; j++) ys.push(r2(y0 + j * ch));
  let d = "";
  const GAP = 1;
  const LEN = 4;
  // the span [from, to] of a mark ending before the cut at c (mm from the paper's edge), or null
  const span = (c) => {
    const a = Math.max(edge, c - GAP - LEN);
    if (c - GAP - a >= 1) return [a, c - GAP];
    if (!edge) return null;
    const t = Math.max(MARK_REACH, c - 0.5 - LEN);
    return c - 0.5 - t >= 1.5 ? [t, c - 0.5] : null;
  };
  const sy = span(y0);
  xs.forEach((x, i) => {
    const inner = i > 0 && i < cols;
    if (y0 >= GAP + 2) {
      if (sy) d += `M${x} ${r2(sy[0])}V${r2(sy[1])}M${x} ${r2(PH - sy[1])}V${r2(PH - sy[0])}`;
    } else if (inner) d += `M${x} 0V${LEN}M${x} ${PH - LEN}V${PH}`;
  });
  const sx = span(x0);
  ys.forEach((y, j) => {
    const inner = j > 0 && j < rows;
    if (x0 >= GAP + 2) {
      if (sx) d += `M${r2(sx[0])} ${y}H${r2(sx[1])}M${r2(PW - sx[1])} ${y}H${r2(PW - sx[0])}`;
    } else if (inner) d += `M0 ${y}H${LEN}M${PW - LEN} ${y}H${PW}`;
  });
  return d ? `<g class="cut-marks"><path d="${d}" stroke="#9A8F84" stroke-width=".2" fill="none"/></g>` : `<g class="cut-marks"></g>`;
}

// One sheet: the theme's defs, then every card at its place, then the crop marks. A card's w and h
// (its trim, mm) go on its group as data-w and data-h, for the real-browser check (themes.test.js).
export function sheetSvg(PW, PH, defs, cards, marks) {
  const body = cards.map((c) => `<g data-card="${c.i}" data-w="${c.w}" data-h="${c.h}" transform="translate(${c.x} ${c.y})">${c.svg}</g>`).join("");
  const d = String(defs || "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" width="${PW}mm" height="${PH}mm">` +
    (/^\s*<defs\b/.test(d) ? d : d ? `<defs>${d}</defs>` : "") + body + (marks || "") + "</svg>";
}
