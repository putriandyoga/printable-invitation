// Pure ES module: usable from Node and the browser.
// Hydrangea Blue: tokens and art for the core pieces. Dusty-blue hydrangea heads in the corners,
// each a soft dome of small four-petal florets whose petals are translucent, so the blue deepens
// where they overlap; a few serrated leaves in a cool sage; a silver hairline on the scalloped
// card with a pearl dot in every scallop. All drawn here as original paths:
//   floret  four rounded sepals round a small eye (three shapes, in <defs>, placed with <use>);
//   head    florets massed on a dome, lit from the upper left, the rim florets foreshortened;
//   leaf    an ovate leaf with a serrated edge, a pointed tip and curved side veins.
// The clusters live in the corners; the centre stays calm and cool, with a fine divider and a
// small hydrangea head as the emblem.
import { withArtDefaults } from "../../engine/core/makeCorePieces.js";
import { marginsFor } from "../../engine/core/layout.js";
import { mix } from "../../engine/core/tokens.js";
import { fittedMetrics } from "../../engine/core/fontWidths.js";
import widths from "./widths.js";

const r = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DEG = Math.PI / 180;

export const tokens = {
  palette: {
    paper: "#F5F8FB",
    ink: "#23364A",
    names: "#23364A",
    accent: "#7E9CC0",
    accent2: "#B9C6D3",
    // kickers and the script titles: a deeper dusty blue (4.7:1 on mist), as the accent is pale
    muted: "#56718F",
    // the silver hairlines
    line: "#9EA9B4",
    // the small capital labels (event labels, menu courses, programme times): 5.6:1 on mist
    label: "#4A6587",
    // the small script lines in Alex Brush, a thin face: 5.3:1 on mist
    script: "#4D6A8C",
  },
  fonts: {
    display: "Cormorant Garamond, Georgia, serif",
    serif: "Crimson Pro, Georgia, serif",
    sans: "Nunito Sans, system-ui, sans-serif",
    script: "Alex Brush, cursive",
  },
  card: "scallop",
  stocks: [
    { id: "mist", label: "Mist card", color: "#F5F8FB", labelColor: "#4A6587", scriptColor: "#4D6A8C" },
    { id: "white", label: "White card", color: "#FFFFFF", labelColor: "#4A6587", scriptColor: "#4D6A8C" },
    { id: "midnight", label: "Midnight blue card", color: "#23364A", labelColor: "#C9D6E4", scriptColor: "#C9D6E4",
      ink: "#EEF3F8", names: "#F4F7FA", accent: "#A9C0DC", accent2: "#6F86A0", muted: "#C9D6E4", line: "#B8C2CC" },
  ],
  // Cormorant capitals for the names, Crimson Pro for the text, Nunito Sans kickers widely tracked.
  // Alex Brush has one weight, so it is never set bold.
  type: {
    kicker: { weight: 600, track: 0.26 },
    label: { weight: 700, track: 0.18 },
    names: { weight: 500, track: 0.08 },
    fullname: { weight: 500, track: 0.01 },
    amp: { weight: 400 },
    title: { weight: 400, color: "muted" },
    script: { weight: 400 },
    body: { weight: 400 },
    detail: { weight: 500 },
    small: { weight: 400 },
    date: { weight: 500, track: 0.04 },
    bigdate: { weight: 500 },
    number: { weight: 500 },
    // the calendar's numbers at the regular weight, the day itself a step bolder: an airy theme
    calDay: { weight: 400 },
    calMark: { weight: 600 },
  },
  // Widths measured in Chromium from the theme's own font files, every character by style and
  // weight (widths.js, written by scripts/font-widths.mjs).
  metrics: fittedMetrics(widths),
  emblem: 26,
};

const DISPLAY = tokens.fonts.display;
const SCRIPT = tokens.fonts.script;

/* ---------- colour ---------- */

// The colours the flowers draw in on a stock: pale, mid and deep blue florets with a touch of
// lavender, a cool sage leaf, the dome's faint body and a fine petal edge.
function inks(o) {
  if (o.dark) {
    return {
      pale: mix(o.accent, "#FFFFFF", 0.4),
      mid: o.accent,
      deep: mix(o.accent, o.accent2, 0.45),
      lilac: mix(o.accent, "#C7B9E6", 0.4),
      edge: mix(o.accent, "#FFFFFF", 0.55),
      eye: mix(o.line, "#FFFFFF", 0.3),
      leaf: mix(o.accent2, "#8FB3A3", 0.55),
      vein: mix(o.accent2, "#FFFFFF", 0.45),
      body: mix(o.paper, o.accent, 0.2),
      under: mix(o.paper, o.accent, 0.08),
      k: 1.25,
    };
  }
  return {
    pale: mix(o.accent, o.accent2, 0.6),
    mid: o.accent,
    deep: mix(o.accent, o.ink, 0.3),
    lilac: mix(o.accent, "#9A8CC4", 0.35),
    edge: mix(o.accent, o.ink, 0.5),
    eye: mix(o.accent, o.ink, 0.45),
    leaf: mix(o.accent, "#6F9383", 0.7),
    vein: mix(mix(o.accent, "#6F9383", 0.7), o.ink, 0.35),
    body: mix(o.paper, o.accent2, 0.32),
    under: o.paper,
    k: 1,
  };
}

/* ---------- drawing helpers ---------- */

// A small seeded random, so every head is a little different but prints the same every time.
function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A closed, smooth path through the points (Catmull-Rom as cubic Béziers).
function smooth(pts) {
  const n = pts.length;
  const P = (i) => pts[(i + n) % n];
  let d = `M${r(pts[0][0])} ${r(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = P(i - 1);
    const p1 = P(i);
    const p2 = P(i + 1);
    const p3 = P(i + 2);
    d += `C${r(p1[0] + (p2[0] - p0[0]) / 6)} ${r(p1[1] + (p2[1] - p0[1]) / 6)} ${r(p2[0] - (p3[0] - p1[0]) / 6)} ${r(p2[1] - (p3[1] - p1[1]) / 6)} ${r(p2[0])} ${r(p2[1])}`;
  }
  return d + "Z";
}

/* ---------- the floret ---------- */

// One sepal in unit coordinates, from the eye out along +x to radius 1. tip: 0 for a round
// sepal, up to 1 for a softly pointed one; notch: a small dent in the tip.
function sepal(tip, notch, rot) {
  const c = Math.cos(rot * DEG);
  const s = Math.sin(rot * DEG);
  const T = (x, y) => `${r3(x * c - y * s)} ${r3(x * s + y * c)}`;
  const w = 0.5 - tip * 0.08;
  const p = 1 + tip * 0.06;
  return `M${T(0.06, 0)}C${T(0.14, -w * 0.55)} ${T(0.52, -w * 1.08)} ${T(0.84, -w * 0.78)}` +
    (notch ? `Q${T(p, -w * 0.34)} ${T(p - notch, 0)}Q${T(p, w * 0.34)} ${T(0.84, w * 0.78)}` : `Q${T(p + 0.06, 0)} ${T(0.84, w * 0.78)}`) +
    `C${T(0.52, w * 1.08)} ${T(0.14, w * 0.55)} ${T(0.06, 0)}Z`;
}
// The three floret shapes: four sepals each, a little different, and slightly uneven in size.
const FLORETS = [
  [0, 90, 180, 270].map((a, i) => sepal(0, 0.08, a + (i % 2 ? 3 : -2))).join(""),
  [0, 88, 182, 270].map((a) => sepal(0.6, 0, a)).join(""),
  [4, 92, 176, 268].map((a, i) => sepal(0.3, i % 2 ? 0.06 : 0, a)).join(""),
];

// One floret at (x, y), radius rad, turned deg, squashed sq (1 = seen face on).
function floret(x, y, rad, deg, o, { fill, op = 0.5, sq = 1, shape = 0, eye = true } = {}) {
  const c = inks(o);
  const k = rad;
  const sw = r3(clamp(rad * 0.035, 0.03, 0.09) / k);
  let s = `<use href="#hydrangea-fl${shape % 3}" transform="translate(${r(x)} ${r(y)}) rotate(${r(deg)}) scale(${r3(k)} ${r3(k * sq)})" fill="${fill || c.mid}" fill-opacity="${r(Math.min(0.95, op * c.k))}" stroke="${c.edge}" stroke-opacity=".32" stroke-width="${sw}"/>`;
  if (eye && rad >= 0.9) s += `<circle cx="${r(x)}" cy="${r(y)}" r="${r(clamp(rad * 0.09, 0.08, 0.3))}" fill="${c.eye}" fill-opacity=".75"/>`;
  return s;
}

/* ---------- the hydrangea head ---------- */

/**
 * A hydrangea head: a dome of florets centred on (cx, cy), about R in radius, seen a little from
 * above, so the head is a soft oval. The florets are placed on a sunflower spiral, larger at the
 * crown and foreshortened at the rim, lit from the upper left; the rear ones are drawn first. A
 * faint blue body shows between them, over an opaque paper silhouette so lines behind it vanish.
 */
function head(cx, cy, R, o, { seed = 1, squash = 0.86, under = true, density = 1, flipX = false, flipY = false } = {}) {
  const c = inks(o);
  const rand = rng(seed);
  const fr = R * 0.27;
  const n = Math.max(5, Math.round(16 * density * (R >= 5 ? 1.35 : 1)));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = Math.sqrt((i + 0.6) / n);
    const a = i * 137.508 * DEG + seed;
    const rad = R * 0.9 * t;
    const x = cx + rad * Math.cos(a) + (rand() - 0.5) * fr * 0.3;
    const y = cy + rad * Math.sin(a) * squash + (rand() - 0.5) * fr * 0.3;
    pts.push({ x, y, t, a });
  }
  // the rear of the dome (the card's top) first
  pts.sort((p, q) => (p.y - q.y) * (flipY ? -1 : 1));
  // the body: a soft, slightly lumpy oval just inside the florets' reach
  const rim = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const k = R * (0.8 + (rand() - 0.5) * 0.08);
    rim.push([cx + k * Math.cos(a), cy + k * Math.sin(a) * squash]);
  }
  const body = smooth(rim);
  let s = under ? `<path d="${body}" fill="${c.under}"/>` : "";
  s += `<path d="${body}" fill="${c.body}" fill-opacity="0.6"/>`;
  for (const p of pts) {
    // light from the upper left: florets there pale, lower right deep
    // (drawn mirrored in some corners: the light stays on the card's upper left)
    const lx = ((p.x - cx) / R) * (flipX ? -1 : 1);
    const ly = ((p.y - cy) / (R * squash)) * (flipY ? -1 : 1);
    const lit = clamp(0.5 - 0.42 * lx - 0.5 * ly + (rand() - 0.5) * 0.35, 0, 1);
    const pick = rand();
    const fill = pick < 0.12 ? c.lilac : lit > 0.62 ? c.pale : lit < 0.3 ? c.deep : c.mid;
    const size = fr * (1.08 - 0.3 * p.t * p.t) * (0.88 + rand() * 0.24);
    const sq = 1 - 0.34 * p.t * p.t;
    // rim florets tip away from the crown: squash them along the radius
    const deg = p.t > 0.55 ? p.a / DEG + 90 : rand() * 90;
    s += floret(p.x, p.y, size, deg, o, { fill, op: 0.42 + rand() * 0.2, sq, shape: Math.floor(rand() * 3), eye: p.t < 0.8 });
  }
  return s;
}

/* ---------- leaves ---------- */

// A hydrangea leaf's outline as points, base at 0 0, pointing right, len long: ovate, widest
// below the middle, with a drawn-out tip and a serrated edge (teeth leaning toward the tip).
function leafPoints(len, wide = 0.46, bend = 0.04) {
  const teeth = len >= 7 ? 9 : len >= 4 ? 6 : 0;
  const W = len * wide;
  const side = (sgn) => {
    const pts = [];
    const n = 22;
    for (let i = 1; i < n; i++) {
      const u = i / n;
      // width profile: round shoulder near the base, a long taper to the tip
      const wv = W * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 1.1) * (1 - 0.15 * u);
      const tooth = teeth && u > 0.18 && u < 0.92 && i % 2 === 0 ? len * 0.018 : 0;
      const bendY = len * bend * u * u;
      pts.push([len * u + (tooth ? len * 0.012 : 0), sgn * (wv / 2 + tooth) + bendY]);
    }
    return pts;
  };
  return [[0, 0], ...side(-1), [len, len * bend], ...side(1).reverse()];
}
function leafPath(len, wide, bend) {
  const [first, ...rest] = leafPoints(len, wide, bend);
  return `M${r(first[0])} ${r(first[1])}` + rest.map(([x, y]) => `L${r(x)} ${r(y)}`).join("") + "Z";
}
// A leaf with its base at (x, y), pointing at deg, with a midrib and curved side veins.
function leaf(x, y, len, deg, o, { op = 0.5, under = true, wide = 0.46, bend = 0.04 } = {}) {
  const c = inks(o);
  const d = leafPath(len, wide, bend);
  const sw = r(clamp(len * 0.01, 0.05, 0.13));
  let veins = "";
  if (len >= 4) {
    veins += `<path d="M${r(len * 0.02)} 0Q${r(len * 0.5)} ${r(len * bend * 0.2)} ${r(len * 0.93)} ${r(len * bend * 0.85)}" fill="none" stroke="${c.vein}" stroke-opacity=".55" stroke-width="${sw}" stroke-linecap="round"/>`;
    for (const u of [0.2, 0.36, 0.52, 0.68]) {
      for (const sgn of [-1, 1]) {
        const x0 = len * u;
        const y0 = len * bend * u * u * 0.9;
        const reach = len * wide * 0.4 * (1 - u * 0.5);
        veins += `<path d="M${r(x0)} ${r(y0)}Q${r(x0 + reach * 0.5)} ${r(y0 + sgn * reach * 0.55)} ${r(x0 + reach * 1.1)} ${r(y0 + sgn * reach * 0.95)}" fill="none" stroke="${c.vein}" stroke-opacity=".38" stroke-width="${r(sw * 0.7)}" stroke-linecap="round"/>`;
      }
    }
  }
  return `<g transform="translate(${r(x)} ${r(y)}) rotate(${r(deg)})">` +
    (under ? `<path d="${d}" fill="${c.under}"/>` : "") +
    `<path d="${d}" fill="${c.leaf}" fill-opacity="${r(Math.min(0.95, op * c.k))}" stroke="${c.vein}" stroke-opacity=".4" stroke-width="${sw}" stroke-linejoin="round"/>` +
    veins + "</g>";
}

/* ---------- the corner clusters ---------- */

/**
 * A cluster in the size x size square at a corner. It is composed for the top-left corner, in
 * (u, v): mm from the corner along the top edge and down the side, then fitted into the square
 * (scaled down if need be, and kept at least `edge` from the trim) and mirrored to its corner.
 * The light on the heads stays on the card's upper left. The art is drawn at most about a quarter
 * of the card's short side, so large keep-out squares stay airy.
 */
function cluster(w, h, size, which, o) {
  const right = which === "tr" || which === "br";
  const bottom = which === "bl" || which === "br";
  const seed = { tl: 3, tr: 7, bl: 11, br: 17 }[which] + Math.round(size);
  const { m } = marginsFor(w, h);
  const edge = Math.max(2.6, Math.min(m * 0.55, size * 0.18));
  // modest corners: never more than about 0.27 of the short side, nor 40 mm
  const s = Math.min(size, Math.min(w, h) * 0.27, 40);
  if (s < 6) return "";
  const rand = rng(seed * 7);
  const flip = { flipX: right, flipY: bottom };
  // what has been drawn, and how far it reaches
  const parts = [];
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const reach = (x0, y0, x1, y1) => {
    box[0] = Math.min(box[0], x0);
    box[1] = Math.min(box[1], y0);
    box[2] = Math.max(box[2], x1);
    box[3] = Math.max(box[3], y1);
  };
  const H = (u, v, R, opts) => {
    parts.push(head(u, v, R, o, { ...flip, ...opts }));
    reach(u - R * 1.2, v - R * 1.12, u + R * 1.2, v + R * 1.12);
  };
  const L = (u, v, len, deg, opts = {}) => {
    parts.push(leaf(u, v, len, deg, o, opts));
    const c = Math.cos(deg * DEG);
    const sn = Math.sin(deg * DEG);
    for (const [x, y] of leafPoints(len, opts.wide, opts.bend)) {
      const px = u + x * c - y * sn;
      const py = v + x * sn + y * c;
      reach(px, py, px, py);
    }
  };
  const F = (u, v, rad) => {
    const c = inks(o);
    parts.push(floret(u, v, rad, rand() * 90, o, { fill: rand() < 0.5 ? c.mid : c.pale, op: 0.55, shape: Math.floor(rand() * 3) }));
    reach(u - rad * 1.08, v - rad * 1.08, u + rad * 1.08, v + rad * 1.08);
  };

  if (s >= 30) {
    // a full head on the frame's corner with a smaller head nestled against it along one edge,
    // so the two read as one cluster; a leaf trails along the other edge, one tucks in between,
    // and a small one and a loose floret peek out beyond the second head
    const R = s * 0.3;
    const R2 = s * 0.19;
    const along = which === "tl" || which === "br";
    // (a, b): along the trailing edge and across it
    const Q = (a, b) => (along ? [a, b] : [b, a]);
    const B = (deg) => (along ? deg : 90 - deg);
    const ca = R * 1.2;
    const cb = R * 1.1;
    const a2 = ca + R * 0.8 + R2 * 0.55;
    const b2 = Math.max(R2 * 1.1, cb - R * 0.3);
    const bend = along ? 1 : -1;
    L(...Q(ca, cb + R * 0.3), s * 0.46, B(84), { bend: 0.05 * bend });
    L(...Q(ca + R * 0.4, cb + R * 0.2), s * 0.4, B(46), { bend: -0.04 * bend });
    L(...Q(a2 + R2 * 0.3, b2 + R2 * 0.2), s * 0.26, B(16), { bend: -0.05 * bend });
    H(...Q(a2, b2), R2, { seed: seed + 1, density: 0.8 });
    H(...Q(ca, cb), R, { seed });
    F(...Q(a2 + R2 * 1.2, b2 + R2 * 0.95), s * 0.035);
    F(...Q(ca + R * 0.95, cb + R * 1.05), s * 0.03);
  } else if (s >= 20) {
    // one head with a leaf trailing along each edge, one between, and a loose floret
    const R = s * 0.31;
    const c = R * 1.15;
    L(c + R * 0.3, c + R * 0.1, s * 0.44, 10, { bend: 0.05 });
    L(c + R * 0.1, c + R * 0.3, s * 0.44, 80, { bend: -0.05 });
    L(c + R * 0.3, c + R * 0.3, s * 0.3, 45);
    H(c, c, R, { seed });
    F(c + R * 1.25, c + R * 1.05, s * 0.04);
  } else if (s >= 12) {
    // a small head and one leaf
    const R = s * 0.3;
    const c = R * 1.2;
    L(c + R * 0.2, c + R * 0.2, s * 0.5, 45);
    H(c, c, R, { seed, density: 0.7 });
  } else {
    // three florets and a leaf
    L(s * 0.3, s * 0.3, s * 0.6, 45);
    F(s * 0.36, s * 0.3, s * 0.12);
    F(s * 0.52, s * 0.46, s * 0.11);
    F(s * 0.3, s * 0.52, s * 0.1);
  }
  // fit into the square: scale down if too big, then keep `edge` from the trim
  const room = s - edge;
  const k = Math.min(1, room / (box[2] - box[0]), room / (box[3] - box[1]));
  const du = Math.max(edge - box[0] * k, Math.min(0, s - box[2] * k));
  const dv = Math.max(edge - box[1] * k, Math.min(0, s - box[3] * k));
  const mx = right ? `translate(${r(w)} 0) scale(-1 1) ` : "";
  const my = bottom ? `translate(0 ${r(h)}) scale(1 -1) ` : "";
  return `<g transform="${mx}${my}translate(${r3(du)} ${r3(dv)}) scale(${r3(k)})">${parts.join("")}</g>`;
}

/* ---------- the frame's scallops ---------- */

// The cusps between the scallops of o.shape(x, y, w, h), as the engine draws them (tokens.js).
function cusps(x, y, w, h) {
  const s = Math.max(3, Math.min(7, Math.min(w, h) * 0.07));
  const nx = Math.max(2, Math.round(w / s));
  const ny = Math.max(2, Math.round(h / s));
  const out = [];
  for (let i = 1; i < nx; i++) out.push([x + (w / nx) * i, y, 0, 1], [x + (w / nx) * i, y + h, 0, -1]);
  for (let j = 1; j < ny; j++) out.push([x, y + (h / ny) * j, 1, 0], [x + w, y + (h / ny) * j, -1, 0]);
  return out;
}

/* ---------- the art ---------- */

const art = {
  // The three floret shapes, and loose florets scattered for the favor-tag backs.
  defs(o) {
    const c = inks(o);
    const shapes = FLORETS.map((d, i) => `<path id="hydrangea-fl${i}" d="${d}"/>`).join("");
    // a 20 mm tile of two small hydrangea heads, each a dome of eyed florets over a pair of leaves
    // (bare clusters of three or four florets read as grapes), and a few loose florets
    const T = 20;
    const rand = rng(41);
    const cols = [c.mid, c.pale, c.deep, c.lilac];
    let tile = "";
    const fl = (x, y, rad) => floret(x, y, rad, rand() * 90, o, { fill: cols[Math.floor(rand() * 4)], op: 0.55, shape: Math.floor(rand() * 3), eye: false });
    // (the heads lead: at the size of their leaves the tile read as leaf sprigs)
    for (const [x, y, R, seed] of [[5.5, 5.8, 3.9, 3], [14.6, 14.8, 3.3, 7]]) {
      tile += leaf(x - R * 0.2, y + R * 0.5, R * 0.95, 150, o, { op: 0.38, under: false }) + leaf(x + R * 0.2, y + R * 0.5, R * 0.85, 35, o, { op: 0.38, under: false });
      tile += head(x, y, R, o, { seed, under: false, density: 0.8 });
    }
    tile += fl(14.5, 4.5, 0.8) + fl(5, 15.5, 0.75) + fl(10.2, 10.6, 0.6) + fl(19.5, 8.5, 0.6);
    return `${shapes}<pattern id="hydrangea-scatter-${o.stock || "x"}" width="${T}" height="${T}" patternUnits="userSpaceOnUse">${tile}</pattern>`;
  },

  // Hydrangea clusters in the corners: two heads and leaves in large corners, one in small ones.
  corner(w, h, size, which, o) {
    return cluster(w, h, size, which, o);
  },

  // The silver hairline on the scalloped edge, with a pearl dot tucked into every scallop.
  frame(w, h, margin, o) {
    const sw = r(clamp(margin * 0.026, 0.12, 0.2));
    const x = margin;
    const y = margin;
    const W = w - 2 * margin;
    const H = h - 2 * margin;
    let s = `<path d="${o.shape(x, y, W, H)}" fill="none" stroke="${o.line}" stroke-width="${sw}"/>`;
    if (o.card === "scallop") {
      const pr = r(clamp(Math.min(w, h) * 0.0022, 0.16, 0.3));
      const k = clamp(Math.min(w, h) * 0.008, 0.6, 1.1);
      for (const [px, py, dx, dy] of cusps(x, y, W, H)) s += `<circle cx="${r(px + dx * k)}" cy="${r(py + dy * k)}" r="${pr}" fill="${o.line}"/>`;
    }
    return s;
  },

  // Silver hairlines tapering in from each side to three florets, ending in small pearls.
  divider(cx, cy, half, o) {
    const c = inks(o);
    const R = clamp(half * 0.07, 1.05, 1.4);
    const gap = R * 3.2;
    const len = Math.max(2, half - gap);
    const sw = 0.16;
    const taper = (dir) => {
      const x0 = cx + dir * gap;
      const x1 = cx + dir * (gap + len);
      return `<path d="M${r(x0)} ${r(cy - sw / 2)}L${r(x1)} ${r(cy)}L${r(x0)} ${r(cy + sw / 2)}Z" fill="${o.line}"/>` +
        `<circle cx="${r(x1 + dir * 0.75)}" cy="${r(cy)}" r=".24" fill="${o.line}"/>` +
        `<circle cx="${r(x0 - dir * 0.9)}" cy="${r(cy)}" r=".2" fill="${o.line}"/>`;
    };
    return taper(-1) + taper(1) +
      floret(cx - R * 1.45, cy + R * 0.2, R * 0.78, 20, o, { fill: c.pale, op: 0.6, shape: 1 }) +
      floret(cx + R * 1.45, cy + R * 0.2, R * 0.78, 64, o, { fill: c.pale, op: 0.6, shape: 2 }) +
      floret(cx, cy - R * 0.05, R, 45, o, { fill: c.mid, op: 0.6, shape: 0 });
  },

  // A hydrangea head with two leaves; a small head when small; a single floret when tiny.
  motif(cx, cy, size, o) {
    const c = inks(o);
    if (size < 4) return floret(cx, cy, size * 0.42, 45, o, { fill: c.mid, op: 0.7, shape: 0 });
    if (size < 11) return head(cx, cy, size * 0.42, o, { seed: 31, under: false, density: 0.7 });
    const R = size * 0.33;
    // the leaves unequal, so the emblem leans a little, as a cut stem would
    return leaf(cx - R * 0.25, cy + R * 0.4, size * 0.42, 162, o, { under: false, bend: -0.06 }) +
      leaf(cx + R * 0.2, cy + R * 0.5, size * 0.34, 26, o, { under: false, bend: 0.05 }) +
      head(cx, cy - size * 0.04, R, o, { seed: 37 });
  },

  // The initials in Cormorant italic with an Alex Brush "&", inside a scalloped silver ring,
  // with a crescent of florets along its lower edge.
  monogram(cx, cy, size, initials, o) {
    const c = inks(o);
    const H = size;
    const R = H * 0.38;
    const sw = r(clamp(H * 0.007, 0.12, 0.2));
    // the scalloped ring: small arcs bulging outward
    const n = Math.max(16, Math.round((2 * Math.PI * R) / Math.max(2, H * 0.07)));
    const pt = (i) => [cx + R * Math.cos((i / n) * Math.PI * 2 - Math.PI / 2), cy + R * Math.sin((i / n) * Math.PI * 2 - Math.PI / 2)];
    const chord = 2 * R * Math.sin(Math.PI / n);
    let ring = `M${pt(0).map(r).join(" ")}`;
    for (let i = 1; i <= n; i++) ring += `A${r(chord * 0.56)} ${r(chord * 0.56)} 0 0 1 ${pt(i).map(r).join(" ")}`;
    let s = `<path d="${ring}Z" fill="none" stroke="${o.line}" stroke-width="${sw}"/>` +
      // the inner ring no finer than 0.12 mm, the finest line a home printer holds
      `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R - H * 0.045)}" fill="none" stroke="${o.line}" stroke-opacity=".6" stroke-width="${r(Math.max(0.12, sw * 0.6))}"/>`;
    const fs = r(H * 0.24);
    const base = r(cy + H * 0.06);
    const t = (tx, ch) => `<text x="${r(tx)}" y="${base}" text-anchor="middle" font-family="${DISPLAY}" font-style="italic" font-weight="500" font-size="${fs}" fill="${o.names}">${ch}</text>`;
    s += t(cx - R * 0.46, initials[0]) + t(cx + R * 0.46, initials[1]);
    s += `<text x="${r(cx)}" y="${r(cy + H * 0.05)}" text-anchor="middle" font-family="${SCRIPT}" font-size="${r(H * 0.18)}" fill="${o.accent}">&amp;</text>`;
    // the crescent of florets over the ring's lower edge, larger at the bottom
    const rand = rng(53);
    const fl = [];
    for (let i = 0; i < 11; i++) {
      const u = i / 10;
      const a = (150 - 120 * u) * DEG;
      const big = Math.sin(u * Math.PI);
      fl.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R + (rand() - 0.5) * H * 0.02, H * (0.03 + 0.028 * big), u]);
    }
    s += leaf(...[cx + Math.cos(158 * DEG) * R, cy + Math.sin(158 * DEG) * R], H * 0.19, -112, o, { op: 0.5, wide: 0.34 });
    s += leaf(...[cx + Math.cos(22 * DEG) * R, cy + Math.sin(22 * DEG) * R], H * 0.19, -68, o, { op: 0.5, wide: 0.34 });
    for (const [x, y, rad] of fl.sort((p, q) => p[1] - q[1])) {
      s += floret(x, y, rad, rand() * 90, o, { fill: [c.pale, c.mid, c.mid, c.deep, c.lilac][Math.floor(rand() * 5)], op: 0.55, shape: Math.floor(rand() * 3) });
    }
    return s;
  },

  // Loose florets filling the rect, drawn smaller on small areas.
  pattern(x, y, w, h, opacity, o) {
    const k = clamp(Math.min(w, h) / 80, 0.55, 1.3);
    const fill = `url(#hydrangea-scatter-${o.stock || "x"})`;
    return `<g opacity="${r(Math.min(1, opacity) * 0.5)}" transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="${fill}"/></g>`;
  },

  // A silver hairline around the photo in its own shape; larger windows get a string of pearls
  // just outside it, like the card's frame.
  photoFrame(x, y, w, h, o) {
    const g = 1.5;
    let s = `<path d="${o.shape(x - g, y - g, w + 2 * g, h + 2 * g)}" fill="none" stroke="${o.line}" stroke-width=".2"/>`;
    if (Math.min(w, h) >= 45) {
      const q = g + 1.1;
      s += `<path d="${o.shape(x - q, y - q, w + 2 * q, h + 2 * q)}" fill="none" stroke="${o.line}" stroke-width=".42" stroke-linecap="round" stroke-dasharray="0 1.9"/>`;
    }
    return s;
  },
};

export default withArtDefaults(art);
