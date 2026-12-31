// Pure ES module: usable from Node and the browser.
// Eucalyptus Sage: tokens and art for the core pieces, in modern botanical line art. Two plants,
// both drawn here as original paths:
//   eucalyptus  a fine stem with round, slightly pointed leaves in pale sage, outlined in ink;
//   olive       a fine stem with narrow pointed leaves in deeper sage and a few small olives.
// The arch card does the framing: a single hairline arch, a sprig that follows the arch's shoulder
// at the top corners, a sprig rising from the bottom corners, one sprig as the divider, and air.
import { withArtDefaults } from "../../engine/core/makeCorePieces.js";
import { marginsFor } from "../../engine/core/layout.js";
import { mix } from "../../engine/core/tokens.js";
import { fittedMetrics } from "../../engine/core/fontWidths.js";
import widths from "./widths.js";

const r = (n) => Math.round(n * 100) / 100;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DEG = Math.PI / 180;

export const tokens = {
  palette: {
    paper: "#FAF8F2",
    ink: "#2F3A32",
    names: "#2F3A32",
    accent: "#8FA58C",
    accent2: "#C8D3C0",
    muted: "#5E7262",
    line: "#8FA58C",
    // the small capital labels (event labels, menu courses, the quote's author): the sage accent is
    // too pale for 3 mm capitals, so they take a deeper sage (5.6:1 on ivory; each stock sets its own)
    label: "#56695A",
  },
  fonts: {
    display: "Cormorant, Georgia, serif",
    serif: "EB Garamond, Georgia, serif",
    sans: "Montserrat, system-ui, sans-serif",
    script: "Allura, cursive",
  },
  card: "arch",
  stocks: [
    { id: "ivory", label: "Ivory card", color: "#FAF8F2", labelColor: "#56695A" },
    { id: "white", label: "White card", color: "#FFFFFF", labelColor: "#56695A" },
    { id: "sage", label: "Sage mist card", color: "#E3E8DD", labelColor: "#4E6152", accent2: "#F4F6F0", muted: "#4F6354", line: "#7E957B" },
    { id: "forest", label: "Forest green card", color: "#2F3A32", labelColor: "#C6D1C1", ink: "#F1EFE6", names: "#F6F4EC", accent: "#B7C8B2", accent2: "#5F7563", muted: "#C6D1C1", line: "#8FA58C" },
  ],
  // Light, airy type: Cormorant capitals for the names, EB Garamond for the text, Montserrat kickers
  // widely tracked. Allura has one weight, so it is never set bold.
  type: {
    kicker: { weight: 500, track: 0.3 },
    label: { weight: 500, track: 0.22 },
    names: { weight: 500, track: 0.1 },
    fullname: { weight: 600, track: 0.02 },
    amp: { weight: 400 },
    title: { weight: 400, color: "muted" },
    script: { weight: 400 },
    body: { weight: 400 },
    detail: { weight: 500 },
    small: { weight: 400 },
    date: { weight: 600, track: 0.06 },
    bigdate: { weight: 500 },
    number: { weight: 400 },
    // the calendar's numbers at the regular weight, the day itself a step bolder: an airy theme
    calDay: { weight: 400 },
    calMark: { weight: 600 },
  },
  // Widths measured in Chromium from the theme's own font files, every character by style and
  // weight (widths.js, written by scripts/font-widths.mjs).
  metrics: fittedMetrics(widths),
  emblem: 22,
};

const DISPLAY = tokens.fonts.display;

/* ---------- colour ---------- */

// The colours the plants draw in on a stock: pale eucalyptus leaves, deeper olive leaves, ink lines.
function inks(o) {
  return {
    outline: o.dark ? mix(o.ink, o.paper, 0.15) : o.ink,
    euc: o.accent2,
    olive: o.dark ? mix(o.accent, o.paper, 0.35) : o.accent,
    fruit: o.dark ? o.accent : mix(o.ink, o.accent, 0.35),
  };
}

/* ---------- leaves ---------- */

// A leaf's outline, base at 0 0, pointing right, len long.
// kind "euc": round and slightly pointed; "olive": narrow and pointed.
function leafPath(kind, len) {
  const L = len;
  if (kind === "olive") {
    const W = L * 0.15;
    return `M0 0C${r(L * 0.22)} ${r(-W * 1.25)} ${r(L * 0.66)} ${r(-W * 1.15)} ${r(L)} 0C${r(L * 0.66)} ${r(W * 1.15)} ${r(L * 0.22)} ${r(W * 1.25)} 0 0Z`;
  }
  const W = L * 0.5;
  return `M0 0C${r(L * 0.02)} ${r(-W * 0.95)} ${r(L * 0.62)} ${r(-W * 1.22)} ${r(L)} 0C${r(L * 0.62)} ${r(W * 1.22)} ${r(L * 0.02)} ${r(W * 0.95)} 0 0Z`;
}
// The leaf with its base at (x, y), pointing at deg (0 = right, -90 = up), with a fine vein.
function leaf(kind, x, y, len, deg, o, { vein = true, sw } = {}) {
  const c = inks(o);
  const w = sw || r(clamp(len * 0.035, 0.1, 0.2));
  const fill = kind === "olive" ? c.olive : c.euc;
  let s = `<g transform="translate(${r(x)} ${r(y)}) rotate(${r(deg)})">` +
    `<path d="${leafPath(kind, len)}" fill="${fill}" stroke="${c.outline}" stroke-width="${w}" stroke-linejoin="round"/>`;
  if (vein && len >= 2.6) s += `<path d="M${r(len * 0.1)} 0Q${r(len * 0.5)} ${r(kind === "olive" ? 0 : -len * 0.03)} ${r(len * (kind === "olive" ? 0.82 : 0.72))} 0" fill="none" stroke="${c.outline}" stroke-width="${r(w * 0.7)}" stroke-linecap="round" opacity=".7"/>`;
  return s + "</g>";
}

/* ---------- stems ---------- */

// A cubic stem from p0 to p3: point and direction (degrees) at t.
function cubic(p0, p1, p2, p3) {
  const at = (t) => {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  };
  const dir = (t) => {
    const a = at(Math.max(0, t - 0.01));
    const b = at(Math.min(1, t + 0.01));
    return Math.atan2(b[1] - a[1], b[0] - a[0]) / DEG;
  };
  const d = `M${r(p0[0])} ${r(p0[1])}C${r(p1[0])} ${r(p1[1])} ${r(p2[0])} ${r(p2[1])} ${r(p3[0])} ${r(p3[1])}`;
  return { at, dir, d };
}

// A circular arc stem about (cx, cy), radius rad, from angle a0 to a1 (degrees, y down).
function arcStem(cx, cy, rad, a0, a1) {
  const pt = (a) => [cx + rad * Math.cos(a * DEG), cy + rad * Math.sin(a * DEG)];
  const at = (t) => pt(a0 + (a1 - a0) * t);
  const dir = (t) => a0 + (a1 - a0) * t + (a1 > a0 ? 90 : -90);
  const [x0, y0] = pt(a0);
  const [x1, y1] = pt(a1);
  const d = `M${r(x0)} ${r(y0)}A${r(rad)} ${r(rad)} 0 0 ${a1 > a0 ? 1 : 0} ${r(x1)} ${r(y1)}`;
  return { at, dir, d };
}

/**
 * A sprig along a stem, from its base (t = 0) to its tip (t = 1).
 * kind: "euc" | "olive"; n: leaves along the stem; L: the largest leaf; ang: the leaves' angle off
 * the stem; side: 1 alternates from the left, -1 from the right; olives: small fruits on olive sprigs,
 * by turns on either side, or all on fruitSide (1 or -1).
 */
function sprig(kind, stem, n, L, o, { ang = 50, start = 0.14, side = 1, olives = 0, fruitSide = 0, sw } = {}) {
  const c = inks(o);
  const lw = sw || r(clamp(L * 0.05, 0.14, 0.28));
  let leaves = "";
  let fruits = "";
  const ts = [];
  for (let i = 0; i < n; i++) ts.push(start + ((0.9 - start) * i) / Math.max(1, n - 1));
  ts.forEach((t, i) => {
    const [x, y] = stem.at(t);
    const dir = stem.dir(t);
    const len = L * (1 - 0.42 * t);
    const sd = (i % 2 ? -1 : 1) * side;
    leaves += leaf(kind, x, y, len, dir + sd * ang * (1 - 0.25 * t), o);
  });
  // the tip: one leaf along the stem
  const [tx, ty] = stem.at(1);
  const tip = leaf(kind, tx, ty, L * 0.5, stem.dir(1), o);
  if (kind === "olive" && olives) {
    for (let k = 0; k < olives; k++) {
      const t = 0.3 + (0.45 * k) / Math.max(1, olives - 1);
      const [x, y] = stem.at(t);
      const dd = (stem.dir(t) + (fruitSide || (k % 2 ? 1 : -1) * side) * 70) * DEG;
      const rr = L * 0.42;
      const fx = x + Math.cos(dd) * rr;
      const fy = y + Math.sin(dd) * rr;
      fruits += `<path d="M${r(x)} ${r(y)}L${r(fx)} ${r(fy)}" stroke="${c.outline}" stroke-width="${r(lw * 0.7)}"/>` +
        `<ellipse cx="${r(fx + Math.cos(dd) * L * 0.16)}" cy="${r(fy + Math.sin(dd) * L * 0.16)}" rx="${r(L * 0.2)}" ry="${r(L * 0.14)}" transform="rotate(${r(dd / DEG)} ${r(fx + Math.cos(dd) * L * 0.16)} ${r(fy + Math.sin(dd) * L * 0.16)})" fill="${c.fruit}" stroke="${c.outline}" stroke-width="${r(lw * 0.6)}"/>`;
    }
  }
  const stemSvg = `<path d="${stem.d}" fill="none" stroke="${c.outline}" stroke-width="${lw}" stroke-linecap="round"/>`;
  return stemSvg + fruits + leaves + tip;
}

/* ---------- the arch ---------- */

// The frame's arch for the box (m, m, w - 2m, h - 2m): the radius of its shoulders and their
// centres. Upright cards take the card shape's own round top (tokens.js). A landscape card would get
// a shallow dome whose sides are shorter than the guest book's writing rows, so there the frame is
// a wide window with rounded shoulders and a flat top instead: it holds everything the layout puts
// inside the round top, and more.
function archOf(w, h, m) {
  const bw = w - 2 * m;
  const bh = h - 2 * m;
  const wide = bw > bh * 1.15;
  const R = wide ? bh * 0.34 : Math.min(bw / 2, bh * 0.8);
  return { R, wide, left: [m + R, m + R], right: [w - m - R, m + R] };
}

// The outline of that frame.
function archFrame(w, h, m, o) {
  const a = archOf(w, h, m);
  if (!a.wide) return o.shape(m, m, w - 2 * m, h - 2 * m);
  const k = Math.min(2, Math.min(w, h) * 0.03);
  const x0 = m;
  const x1 = w - m;
  const y0 = m;
  const y1 = h - m;
  const R = a.R;
  return `M${r(x0)} ${r(y1 - k)}V${r(y0 + R)}A${r(R)} ${r(R)} 0 0 1 ${r(x0 + R)} ${r(y0)}H${r(x1 - R)}A${r(R)} ${r(R)} 0 0 1 ${r(x1)} ${r(y0 + R)}` +
    `V${r(y1 - k)}A${r(k)} ${r(k)} 0 0 1 ${r(x1 - k)} ${r(y1)}H${r(x0 + k)}A${r(k)} ${r(k)} 0 0 1 ${r(x0)} ${r(y1 - k)}Z`;
}

/* ---------- the art ---------- */

const art = {
  // A loose scatter of small outlined leaves (favor-tag backs), one pattern per stock.
  defs(o) {
    const T = 16;
    const one = (x, y, deg) => {
      const t = deg * DEG;
      const len = 7;
      const ex = x + Math.cos(t) * len;
      const ey = y + Math.sin(t) * len;
      const stem = cubic([x, y], [x + Math.cos(t + 0.25) * len * 0.35, y + Math.sin(t + 0.25) * len * 0.35], [ex - Math.cos(t - 0.2) * len * 0.3, ey - Math.sin(t - 0.2) * len * 0.3], [ex, ey]);
      return sprig("euc", stem, 4, 2.2, o, { ang: 48, start: 0.2, sw: 0.14 });
    };
    // a half-drop: sprigs leaning up-right, and between them sprigs leaning down-left
    const tile = one(2.5, 6.5, -40) + one(18.5, 6.5, -40) + one(13.5, 9, 145) + one(13.5, -7, 145) + one(-2.5, 9, 145);
    return `<pattern id="eucalyptus-leaves-${o.stock || "x"}" width="${T}" height="${T}" patternUnits="userSpaceOnUse">${tile}</pattern>`;
  },

  // Bottom corners: a sprig rising from the corner (eucalyptus on the left, olive on the right).
  // Top corners: a sprig following the inside of the arch's shoulder.
  corner(w, h, size, which, o) {
    const { m } = marginsFor(w, h);
    const s = Math.min(size, clamp(Math.min(w, h) * 0.3, 12, 46));
    const right = which === "tr" || which === "br";
    const bottom = which === "bl" || which === "br";
    const kind = right ? "olive" : "euc";
    const L = clamp(s * 0.15, 2.2, 6.2);
    if (!bottom && o.card === "arch") {
      // the sprig grows along the arch line itself, from low on the shoulder toward the crown, as
      // far as its inner leaves stay inside the corner square; nothing when too little fits
      const a = archOf(w, h, m);
      const rad = a.R;
      const [cx, cy] = right ? a.right : a.left;
      // angles (y down), worked out on the left shoulder (180 = level with its centre, 270 = the
      // top) and mirrored for the right
      const lim = s - L * 0.55 - 0.5;
      const ax = right ? w - cx : cx;
      const lo = 180 + Math.asin(clamp((cy - lim) / rad, -1, 1)) / DEG;
      const hi = Math.min(270, 180 + Math.acos(clamp((ax - lim) / rad, -1, 1)) / DEG);
      const span = (hi - lo) * DEG * rad;
      if (span < 10) return "";
      const stem = arcStem(cx, cy, rad, right ? 540 - lo : lo, right ? 540 - hi : hi);
      const n = clamp(Math.round(span / (L * 0.9)), 3, 10);
      return sprig(kind, stem, n, L, o, { side: right ? 1 : -1, ang: kind === "olive" ? 36 : 46, olives: kind === "olive" && s >= 24 ? 2 : 0 });
    }
    // a sprig rising from the corner, leaning in
    const X = (u) => (right ? w - u : u);
    const Y = (v) => (bottom ? h - v : v);
    const b = m + 1.8;
    const top = s - L * 0.7 - 0.5;
    const p0 = [X(b), Y(b)];
    // big corners rise steeply along the side; small ones lean further in, closer to the bottom
    const k = clamp((s - 14) / 20, 0, 1);
    const reach = 0.42 + (1 - k) * 0.5;
    const rise = 0.5 + k * 0.5;
    const p1 = [X(b + (top - b) * 0.05 * (1 + (1 - k) * 3)), Y(b + (top - b) * 0.45 * rise)];
    const p2 = [X(b + (top - b) * reach * 0.5), Y(b + (top - b) * 0.8 * rise)];
    const p3 = [X(b + (top - b) * reach), Y(b + (top - b) * rise)];
    const n = clamp(Math.round((top - b) / (L * 0.85)), 3, 8);
    // olives hang on the inner side, so none crosses the frame
    let out = sprig(kind, cubic(p0, p1, p2, p3), n, L, o, { side: right ? -1 : 1, ang: kind === "olive" ? 36 : 50, olives: kind === "olive" && s >= 24 ? 2 : 0, fruitSide: -1 });
    if (s >= 36) {
      // a large corner gets a second, shorter stem of the other plant from the same base, leaning
      // further in along the bottom
      const q = top - b;
      const other = kind === "olive" ? "euc" : "olive";
      const stem = cubic(p0, [X(b + q * 0.25), Y(b + q * 0.18)], [X(b + q * 0.45), Y(b + q * 0.3)], [X(b + q * 0.66), Y(b + q * 0.5)]);
      out = sprig(other, stem, 4, L * 0.8, o, { side: right ? 1 : -1, ang: other === "olive" ? 36 : 50, start: 0.25 }) + out;
    }
    return out;
  },

  // A single hairline arch (archFrame), with a small pair of leaves at its crown.
  frame(w, h, margin, o) {
    const sw = r(clamp(margin * 0.035, 0.16, 0.3));
    const d = o.card === "arch" ? archFrame(w, h, margin, o) : o.shape(margin, margin, w - 2 * margin, h - 2 * margin);
    let s = `<path d="${d}" fill="none" stroke="${o.line}" stroke-width="${sw}"/>`;
    if (o.card === "arch" && w >= 40) {
      const L = clamp(Math.min(w, h) * 0.028, 1.6, 4);
      s += `<rect x="${r(w / 2 - L * 0.9)}" y="${r(margin - 0.4)}" width="${r(L * 1.8)}" height=".8" fill="${o.paper}"/>`;
      s += leaf("euc", w / 2, margin, L, -150, o, { vein: false }) + leaf("euc", w / 2, margin, L, -30, o, { vein: false });
      s += `<circle cx="${r(w / 2)}" cy="${r(margin)}" r="${r(L * 0.12)}" fill="${inks(o).outline}"/>`;
    }
    return s;
  },

  // One eucalyptus sprig, lying across the centre: a bare stem from the left, then round leaves
  // by turns above and below, getting smaller toward the tip.
  divider(cx, cy, half, o) {
    const len = clamp(half * 1.25, 13, 32);
    const L = clamp(len * 0.11, 2.2, 2.9);
    const x0 = cx - len / 2;
    const x1 = cx + len / 2 - L * 0.45;
    const stem = cubic([x0, cy + 0.15], [x0 + len * 0.3, cy - 0.3], [x0 + len * 0.62, cy + 0.3], [x1, cy - 0.1]);
    const n = clamp(Math.round(len / 3.4), 3, 9);
    return sprig("euc", stem, n, L, o, { ang: 56, start: 0.3 });
  },

  // A small eucalyptus sprig and an olive sprig crossed at their stems; one round leaf when tiny.
  motif(cx, cy, size, o) {
    if (size < 5) return leaf("euc", cx - size * 0.4, cy + size * 0.1, size * 0.85, -20, o, { vein: false, sw: 0.08 });
    if (size < 12) {
      const stem = cubic([cx - size * 0.2, cy + size * 0.45], [cx - size * 0.15, cy + size * 0.1], [cx, cy - size * 0.2], [cx + size * 0.12, cy - size * 0.42]);
      return sprig("euc", stem, 4, size * 0.3, o, { ang: 55, start: 0.15 });
    }
    // two stems crossed low down, their short cut ends showing below the crossing
    const L = size * 0.17;
    const euc = cubic([cx + size * 0.07, cy + size * 0.47], [cx - size * 0.04, cy + size * 0.22], [cx - size * 0.2, cy - size * 0.08], [cx - size * 0.2, cy - size * 0.42]);
    const olv = cubic([cx - size * 0.07, cy + size * 0.47], [cx + size * 0.04, cy + size * 0.24], [cx + size * 0.2, cy - size * 0.02], [cx + size * 0.25, cy - size * 0.36]);
    return sprig("olive", olv, 5, L * 1.05, o, { ang: 36, side: -1, olives: 2, start: 0.3 }) + sprig("euc", euc, 5, L, o, { ang: 50, start: 0.3 });
  },

  // The initials under a fine arch, held by a eucalyptus sprig on the left and an olive sprig on
  // the right, meeting below.
  monogram(cx, cy, size, initials, o) {
    const H = size;
    const aw = H * 0.5;
    const ah = H * 0.7;
    const x = cx - aw / 2;
    const y = cy - ah / 2 - H * 0.04;
    const sw = r(clamp(H * 0.009, 0.14, 0.26));
    const c = inks(o);
    let s = `<path d="${o.shape(x, y, aw, ah)}" fill="none" stroke="${o.line}" stroke-width="${sw}"/>`;
    const fs = r(H * 0.2);
    const base = r(cy + H * 0.08);
    const t = (tx, ch) => `<text x="${r(tx)}" y="${base}" text-anchor="middle" font-family="${DISPLAY}" font-size="${fs}" font-weight="500" fill="${o.names}">${ch}</text>`;
    s += t(cx - aw * 0.22, initials[0]) + t(cx + aw * 0.22, initials[1]);
    s += `<path d="M${r(cx)} ${r(cy - H * 0.02)}V${r(cy + H * 0.1)}" stroke="${o.line}" stroke-width="${r(sw * 0.8)}"/>`;
    // the two sprigs from below the arch, rising up its sides
    const L = H * 0.12;
    const by = y + ah + H * 0.06;
    const euc = cubic([cx - H * 0.04, by], [cx - aw * 0.75, by + H * 0.02], [x - H * 0.1, y + ah * 0.6], [x - H * 0.06, y + ah * 0.22]);
    const olv = cubic([cx + H * 0.04, by], [cx + aw * 0.75, by + H * 0.02], [x + aw + H * 0.1, y + ah * 0.6], [x + aw + H * 0.06, y + ah * 0.22]);
    s += sprig("euc", euc, 4, L, o, { ang: 50, side: -1, start: 0.2 });
    s += sprig("olive", olv, 4, L * 1.1, o, { ang: 34, side: 1, start: 0.2, olives: H >= 24 ? 1 : 0 });
    s += `<circle cx="${r(cx)}" cy="${r(by)}" r="${r(H * 0.012)}" fill="${c.outline}"/>`;
    return s;
  },

  // The scattered leaves filling the rect, drawn smaller on small areas.
  pattern(x, y, w, h, opacity, o) {
    const k = clamp(Math.min(w, h) / 100, 0.5, 1.4);
    const fill = `url(#eucalyptus-leaves-${o.stock || "x"})`;
    return `<g opacity="${r(Math.min(1, opacity) * 0.5)}" transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="${fill}"/></g>`;
  },

  // A hairline around the photo, in its own shape: the corners carry the plants.
  photoFrame(x, y, w, h, o) {
    const g = 1.6;
    return `<path d="${o.shape(x - g, y - g, w + 2 * g, h + 2 * g)}" fill="none" stroke="${o.line}" stroke-width=".22"/>`;
  },
};

export default withArtDefaults(art);
