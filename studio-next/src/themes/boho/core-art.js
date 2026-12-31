// Pure ES module: usable from Node and the browser.
// Terracotta Boho: tokens and art for the core pieces, warm and earthy, in terracotta and sand.
// Three dried-flower shapes, all drawn here as original paths:
//   pampas  a feathery plume: a fine stalk, then soft strands leaning toward the tip;
//   spear   a dried palm spear: a narrow pointed blade of pleats on a thin stalk;
//   fan     a fan palm: pointed pleated segments radiating from the stalk, like a small sun.
// And the sun arch: a rising half-sun with fine rays, and the arch card's frame lined with a sand
// band like a rainbow arch. The plants gather in the corners; the centre stays calm.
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
    paper: "#F3E6D8",
    ink: "#5B3A29",
    names: "#5B3A29",
    accent: "#C46A43",
    accent2: "#D9B48F",
    // kickers and script titles: a deeper burnt terracotta (5.4:1 on sand); the accent is 3.1:1
    muted: "#934628",
    line: "#C46A43",
    // small capital labels (event labels, menu courses, the quote's author)
    label: "#934628",
    // small script lines ("dengan", "With love,"): a terracotta between the accent and the label
    // (4.78:1 on sand, 5.86:1 on white); the accent was 3.1:1
    script: "#9E4E2D",
  },
  fonts: {
    display: "Cormorant Upright, Georgia, serif",
    serif: "Boho Serif, Georgia, serif",
    sans: "Karla, system-ui, sans-serif",
    // also the titles' font: fonts.title defaults to the script, and so do its measured widths
    script: "Boho Script, cursive",
  },
  card: "arch",
  stocks: [
    { id: "sand", label: "Sand card", color: "#F3E6D8", labelColor: "#934628" },
    { id: "white", label: "White card", color: "#FFFFFF", labelColor: "#934628", accent2: "#E2C4A4" },
    {
      // script lines in a pale peach near the accent (4.82:1; the accent is 4.23:1)
      id: "terracotta", label: "Terracotta card", color: "#8A4128", labelColor: "#F3DCC2", scriptColor: "#F0CBA8",
      ink: "#F8EEE2", names: "#FBF4EB", accent: "#EDBB94", accent2: "#A65434", muted: "#F3DCC2", line: "#E3A57C",
    },
  ],
  // Cormorant Upright capitals for the names, Lora for the text, Karla kickers widely tracked.
  // Sacramento has one weight, so it is never set bold.
  type: {
    kicker: { weight: 600, track: 0.28 },
    label: { weight: 700, track: 0.2 },
    names: { weight: 500, track: 0.08 },
    fullname: { weight: 600, track: 0.01 },
    amp: { weight: 400 },
    title: { weight: 400, color: "muted", lh: 1.6 },
    script: { weight: 400 },
    body: { weight: 400 },
    detail: { weight: 500 },
    small: { weight: 400 },
    date: { weight: 600, track: 0.05 },
    bigdate: { weight: 500 },
    number: { weight: 500 },
    // Cormorant Upright has no italic: the calendar's month stands upright
    calMonth: { italic: false },
  },
  // Widths measured in Chromium from the theme's own font files, every character by style and
  // weight (widths.js, written by scripts/font-widths.mjs).
  metrics: fittedMetrics(widths),
  emblem: 32,
};

const DISPLAY = tokens.fonts.display;

/* ---------- colour ---------- */

// The colours the art draws in on a stock: sand plumes, terracotta palms and sun, a soft stalk.
function inks(o) {
  if (o.dark) {
    return {
      stalk: mix(o.ink, o.paper, 0.4),
      plume: mix(o.ink, o.paper, 0.3),
      light: o.ink,
      strand: mix(o.ink, o.paper, 0.15),
      palm: o.accent,
      palmDeep: mix(o.accent, o.paper, 0.22),
      fold: o.paper,
      sun: o.accent,
      band: o.accent2,
    };
  }
  return {
    stalk: mix(o.ink, o.accent2, 0.4),
    plume: o.accent2,
    light: mix(o.accent2, "#FFFFFF", 0.45),
    strand: mix(o.accent2, o.ink, 0.4),
    palm: o.accent,
    palmDeep: mix(o.accent, o.ink, 0.22),
    fold: o.paper,
    sun: o.accent,
    band: o.accent2,
  };
}

// A small seeded random: the same drawing every time, a little different per seed.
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
  return stemOf(at);
}
// A circular arc stem about (cx, cy), radius rad, from angle a0 to a1 (degrees, y down).
function arcStem(cx, cy, rad, a0, a1) {
  return stemOf((t) => {
    const a = (a0 + (a1 - a0) * t) * DEG;
    return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
  });
}
// What every stem gives: its point and direction (degrees) at t, its length, and its path from t0 to t1.
function stemOf(at) {
  const dir = (t) => {
    const a = at(Math.max(0, t - 0.01));
    const b = at(Math.min(1, t + 0.01));
    return Math.atan2(b[1] - a[1], b[0] - a[0]) / DEG;
  };
  let len = 0;
  let prev = at(0);
  for (let i = 1; i <= 24; i++) {
    const p = at(i / 24);
    len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    prev = p;
  }
  // the stem as a polyline through 24 points, from t0 to t1
  const d = (t0 = 0, t1 = 1) => {
    let s = "";
    for (let i = 0; i <= 24; i++) {
      const [x, y] = at(t0 + ((t1 - t0) * i) / 24);
      s += `${i ? "L" : "M"}${r(x)} ${r(y)}`;
    }
    return s;
  };
  return { at, dir, len, d };
}

/* ---------- pampas ---------- */

/**
 * A pampas plume along a stem: bare stalk for the first `bare` of it, then a soft, airy plume of
 * fine strands leaning toward the tip, widest a little below its middle. W is the plume's half
 * width; seed varies the strands, so no two plumes are the same.
 */
function pampas(stem, W, o, { seed = 1, bare = 0.32, sw } = {}) {
  const c = inks(o);
  const rnd = rng(seed);
  const plumeLen = stem.len * (1 - bare);
  const env = (u) => (u >= 1 ? 0 : W * Math.pow(Math.sin(Math.PI * (0.03 + u * 0.97)), 0.6) * (1 - 0.25 * u));
  const lw = sw || r(clamp(W * 0.045, 0.06, 0.13));
  // the soft body: a ragged outline around the plume, filled in pale sand
  const side = (sd) => {
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const u = i / 22;
      const t = bare + (1 - bare) * u;
      const [x, y] = stem.at(t);
      const a = (stem.dir(t) + sd * 90) * DEG;
      const e = env(u) * (0.7 + rnd() * 0.08);
      pts.push([x + Math.cos(a) * e, y + Math.sin(a) * e]);
    }
    return pts;
  };
  const body = [...side(-1), ...side(1).reverse()];
  let bodyD = `M${r(body[0][0])} ${r(body[0][1])}`;
  for (let i = 1; i < body.length; i++) bodyD += `L${r(body[i][0])} ${r(body[i][1])}`;
  let s = `<path d="${stem.d(0, bare + (1 - bare) * 0.6)}" fill="none" stroke="${c.stalk}" stroke-width="${r(lw * 1.7)}" stroke-linecap="round"/>`;
  s += `<path d="${bodyD}Z" fill="${c.plume}" opacity="${o.dark ? 0.5 : 0.62}" stroke="${c.plume}" stroke-width="${r(W * 0.25)}" stroke-linejoin="round" stroke-opacity=".5"/>`;
  // the strands: long silky fibres that leave the stalk at a low angle and sweep toward the tip,
  // overlapping, so the plume reads soft rather than ribbed; a few long wisps stray past the edge
  const N = clamp(Math.round(plumeLen * 6), 12, 200);
  let dark = "";
  let light = "";
  let wisp = "";
  for (let i = 0; i < N; i++) {
    const u = clamp((i + rnd()) / N, 0, 0.98);
    const t = bare + (1 - bare) * u;
    const [x, y] = stem.at(t);
    const dir = stem.dir(t);
    for (const sd of [-1, 1]) {
      const k = rnd();
      const long = k > 0.9;
      const deg = 12 + rnd() * 16;
      const reach = env(Math.min(1, u + 0.08)) * (long ? 1.15 + rnd() * 0.25 : 0.55 + rnd() * 0.45);
      if (reach < 0.15) continue;
      // a fibre ends inside the plume's outline (wisps a little past it), so the tip stays pointed
      let len = reach / Math.sin(deg * DEG);
      for (let j = 0; j < 12; j++) {
        const endU = u + (len * Math.cos(deg * DEG)) / plumeLen;
        if (len * Math.sin(deg * DEG) <= env(endU) * (long ? 1.3 : 1.02) + 0.05) break;
        len *= 0.85;
      }
      const a = (dir + sd * deg) * DEG;
      const b = (dir + sd * deg * 1.9) * DEG;
      const ex = x + Math.cos(a) * len;
      const ey = y + Math.sin(a) * len;
      const qx = x + Math.cos(b) * len * 0.45;
      const qy = y + Math.sin(b) * len * 0.45;
      const seg = `M${r(x)} ${r(y)}Q${r(qx)} ${r(qy)} ${r(ex)} ${r(ey)}`;
      if (long) wisp += seg;
      else if (k < 0.32) dark += seg;
      else light += seg;
    }
  }
  s += `<path d="${light}" fill="none" stroke="${c.light}" stroke-width="${r(lw * 1.3)}" stroke-linecap="round" opacity=".9"/>`;
  s += `<path d="${dark}" fill="none" stroke="${c.strand}" stroke-width="${lw}" stroke-linecap="round" opacity=".7"/>`;
  s += `<path d="${wisp}" fill="none" stroke="${c.strand}" stroke-width="${r(lw * 0.8)}" stroke-linecap="round" opacity=".45"/>`;
  return s;
}

/* ---------- palms ---------- */

/**
 * A dried palm spear: a thin stalk from (x, y) at deg, `stalk` long, then a pointed blade `L` long
 * and `W` wide, pleated in chevrons from the rib, its tip split a little.
 */
function spear(x, y, deg, stalk, L, W, o, { seed = 1 } = {}) {
  const c = inks(o);
  const rnd = rng(seed + 7);
  const half = (u) => (W / 2) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.02 + u * 0.98)), 0.6) * (1 - 0.35 * u);
  const edge = (sd) => {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      pts.push([u * L, sd * half(u) * (0.97 + rnd() * 0.06)]);
    }
    return pts;
  };
  const pts = [...edge(-1), [L * 1.03, -W * 0.03], [L * 0.94, 0], [L * 1.03, W * 0.03], ...edge(1).reverse()];
  let d = `M${r(pts[0][0])} ${r(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) d += `L${r(pts[i][0])} ${r(pts[i][1])}`;
  const n = clamp(Math.round(L / 1.1), 6, 26);
  let folds = "";
  for (let k = 1; k < n; k++) {
    const bx = (k / n) * L * 0.96;
    const ex = Math.min(L, bx + W * 0.55);
    const eu = ex / L;
    folds += `M${r(bx)} 0L${r(ex)} ${r(-half(eu) * 0.92)}M${r(bx)} 0L${r(ex)} ${r(half(eu) * 0.92)}`;
  }
  const fw = r(clamp(W * 0.03, 0.06, 0.13));
  return `<g transform="translate(${r(x)} ${r(y)}) rotate(${r(deg)})">` +
    (stalk ? `<path d="M0 0L${r(stalk + 0.3)} 0" stroke="${c.stalk}" stroke-width="${r(fw * 2.2)}" stroke-linecap="round"/>` : "") +
    `<g transform="translate(${r(stalk)} 0)"><path d="${d}Z" fill="${c.palm}"/>` +
    `<path d="${folds}" fill="none" stroke="${c.fold}" stroke-width="${fw}" stroke-linecap="round" opacity=".7"/>` +
    `<path d="M0 0L${r(L * 0.94)} 0" stroke="${c.palmDeep}" stroke-width="${r(fw * 1.5)}" stroke-linecap="round"/></g></g>`;
}

/**
 * A fan palm: n pointed pleats radiating from the top of a stalk, spread over `spread` degrees
 * around deg, R long, by turns in terracotta and a deeper shade, with paper folds between.
 */
function fanPalm(x, y, deg, stalk, R, spread, o, { n = 11 } = {}) {
  const c = inks(o);
  const hx = x + Math.cos(deg * DEG) * stalk;
  const hy = y + Math.sin(deg * DEG) * stalk;
  const fw = r(clamp(R * 0.025, 0.07, 0.14));
  let s = `<path d="M${r(x)} ${r(y)}L${r(hx)} ${r(hy)}" stroke="${c.stalk}" stroke-width="${r(fw * 2.2)}" stroke-linecap="round"/>`;
  const step = spread / n;
  for (let i = 0; i < n; i++) {
    const a = deg - spread / 2 + step * (i + 0.5);
    const len = R * (0.86 + 0.14 * Math.sin(Math.PI * (i + 0.5) / n));
    const p = (ang, rr) => [hx + Math.cos(ang * DEG) * rr, hy + Math.sin(ang * DEG) * rr];
    const [ax, ay] = p(a - step * 0.5, len * 0.84);
    const [tx, ty] = p(a, len);
    const [bx, by] = p(a + step * 0.5, len * 0.84);
    s += `<path d="M${r(hx)} ${r(hy)}L${r(ax)} ${r(ay)}L${r(tx)} ${r(ty)}L${r(bx)} ${r(by)}Z" fill="${i % 2 ? c.palmDeep : c.palm}"/>`;
    s += `<path d="M${r(hx)} ${r(hy)}L${r(ax)} ${r(ay)}" stroke="${c.fold}" stroke-width="${fw}" opacity=".8"/>`;
  }
  s += `<circle cx="${r(hx)}" cy="${r(hy)}" r="${r(R * 0.07)}" fill="${c.palmDeep}"/>`;
  return s;
}

/* ---------- the sun ---------- */

// A rising half-sun on a short horizon at (cx, cy): a disc R in radius and fine tapering rays.
function sun(cx, cy, R, o, { rays = 11, reach = 1.7, horizon = 1.6, full = false } = {}) {
  const c = inks(o);
  let s = "";
  const r0 = R * 1.22;
  const r1 = R * reach;
  const from = full ? 0 : 180;
  const span = full ? 360 : 180;
  for (let i = 0; i < rays; i++) {
    const a = (from + (span * (full ? i : i + 0.5)) / rays) * DEG;
    const wv = R * 0.07;
    const nx = -Math.sin(a) * wv;
    const ny = Math.cos(a) * wv;
    const x0 = cx + Math.cos(a) * r0;
    const y0 = cy + Math.sin(a) * r0;
    const len = i % 2 ? r1 * 0.86 : r1;
    const x1 = cx + Math.cos(a) * len;
    const y1 = cy + Math.sin(a) * len;
    s += `M${r(x0 + nx)} ${r(y0 + ny)}L${r(x1)} ${r(y1)}L${r(x0 - nx)} ${r(y0 - ny)}Z`;
  }
  let out = `<path d="${s}" fill="${c.sun}"/>`;
  out += full
    ? `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R)}" fill="${c.sun}"/>`
    : `<path d="M${r(cx - R)} ${r(cy)}A${r(R)} ${r(R)} 0 0 1 ${r(cx + R)} ${r(cy)}Z" fill="${c.sun}"/>`;
  if (!full && horizon) {
    out += `<path d="M${r(cx - R * horizon)} ${r(cy)}H${r(cx + R * horizon)}" stroke="${o.line}" stroke-width="${r(clamp(R * 0.05, 0.12, 0.3))}" stroke-linecap="round"/>`;
  }
  return out;
}

// Nested half arches (a rainbow arch) about (cx, cy), the outer radius R, in sand and terracotta.
function rainbow(cx, cy, R, o, { bands = 3 } = {}) {
  const c = inks(o);
  const cols = [c.palm, c.band, c.palmDeep, c.band];
  const bw = R / (bands + 1.2);
  let s = "";
  for (let i = 0; i < bands; i++) {
    const rr = R - bw * (i + 0.5);
    s += `<path d="M${r(cx - rr)} ${r(cy)}A${r(rr)} ${r(rr)} 0 0 1 ${r(cx + rr)} ${r(cy)}" fill="none" stroke="${cols[i % cols.length]}" stroke-width="${r(bw * 0.82)}"/>`;
  }
  return s;
}

// The sun arch about (cx, cy), R in radius: a paper half-disc (hiding what grows behind it), a
// terracotta band, a sand band and a rising sun inside them.
function sunArch(cx, cy, R, o) {
  const c = inks(o);
  const b = R * 0.17;
  const half = (rr, fill) => `<path d="M${r(cx - rr)} ${r(cy)}A${r(rr)} ${r(rr)} 0 0 1 ${r(cx + rr)} ${r(cy)}Z" fill="${fill}"/>`;
  return half(R + b * 0.35, o.paper) + half(R, c.palm) + half(R - b, o.paper) + half(R - b * 1.35, c.band) +
    half(R - b * 2.35, o.paper) + half(R - b * 2.75, c.palmDeep);
}

/* ---------- the arch ---------- */

// The frame's arch for the box (m, m, w - 2m, h - 2m): the radius of its shoulders and their
// centres. Upright cards take the card shape's own round top (tokens.js). A landscape card would
// get a shallow dome whose sides are shorter than the guest book's writing rows, so there the frame
// is a wide window with rounded shoulders and a flat top instead (as Eucalyptus does): it holds
// everything the layout puts inside the engine's round top, and more.
function archOf(w, h, m) {
  const bw = w - 2 * m;
  const bh = h - 2 * m;
  const wide = bw > bh * 1.15;
  const R = wide ? bh * 0.34 : Math.min(bw / 2, bh * 0.8);
  return { R, wide, left: [m + R, m + R], right: [w - m - R, m + R] };
}

// The outline of that frame, inset by g (a parallel line inside it).
function archFrame(w, h, m, o, g = 0) {
  const a = archOf(w, h, m);
  if (!a.wide) return o.shape(m + g, m + g, w - 2 * (m + g), h - 2 * (m + g));
  const k = Math.max(0.3, Math.min(2, Math.min(w, h) * 0.03) - g);
  const x0 = m + g;
  const x1 = w - m - g;
  const y0 = m + g;
  const y1 = h - m - g;
  const R = a.R - g;
  return `M${r(x0)} ${r(y1 - k)}V${r(y0 + R)}A${r(R)} ${r(R)} 0 0 1 ${r(x0 + R)} ${r(y0)}H${r(x1 - R)}A${r(R)} ${r(R)} 0 0 1 ${r(x1)} ${r(y0 + R)}` +
    `V${r(y1 - k)}A${r(k)} ${r(k)} 0 0 1 ${r(x1 - k)} ${r(y1)}H${r(x0 + k)}A${r(k)} ${r(k)} 0 0 1 ${r(x0)} ${r(y1 - k)}Z`;
}

/* ---------- sprays ---------- */

/**
 * A dried spray fanning out of a corner at (x, y) into its quarter, about H long: a pampas plume up
 * the side, a palm spear, a fan palm on the diagonal and a second plume along the edge. sx, sy: the
 * directions into the card (1 or -1). Smaller corners drop the fan palm, then the spear.
 */
function spray(x, y, H, sx, sy, o, seed) {
  let s = "";
  // an angle from the edge (0) to the side (90), turned into the quarter (sx, sy)
  const ang = (a) => Math.atan2(sy * Math.sin(a * DEG), sx * Math.cos(a * DEG)) / DEG;
  const stem = (a, len, bend) => {
    const t = ang(a) * DEG;
    const b = ang(a + bend) * DEG;
    const ex = x + Math.cos(t) * len;
    const ey = y + Math.sin(t) * len;
    return cubic([x, y], [x + Math.cos(b) * len * 0.4, y + Math.sin(b) * len * 0.4], [ex - Math.cos(t) * len * 0.3, ey - Math.sin(t) * len * 0.3], [ex, ey]);
  };
  const W = clamp(H * 0.17, 0.9, 5.2);
  // the fan sits low and wide, its outer pleats tucked behind the spear and the plumes, so it reads
  // as part of the bundle rather than a separate flower on a stick
  if (H >= 16) s += fanPalm(x, y, ang(45), H * 0.31, H * 0.36, 150, o, { n: 13 });
  if (H >= 11) s += spear(x, y, ang(64), H * 0.16, H * 0.7, H * 0.17, o, { seed });
  s += pampas(stem(80, H, -10), W, o, { seed, bare: 0.28 });
  s += pampas(stem(H >= 16 ? 18 : 28, H * 0.86, 12), W * 0.9, o, { seed: seed + 3, bare: 0.3 });
  if (H >= 11) {
    // a twine wrap: two fine turns across the stalks
    const c = inks(o);
    const d = H * 0.13;
    const p = (a, rr) => [x + Math.cos(ang(a) * DEG) * rr, y + Math.sin(ang(a) * DEG) * rr];
    const [ax, ay] = p(14, d * 1.02);
    const [bx, by] = p(84, d * 1.02);
    const [kx, ky] = p(49, d * 1.12);
    const tw = r(clamp(H * 0.01, 0.14, 0.3));
    const [cx2, cy2] = p(14, d * 1.22);
    const [dx2, dy2] = p(84, d * 1.22);
    const [lx, ly] = p(49, d * 1.32);
    s += `<path d="M${r(ax)} ${r(ay)}Q${r(kx)} ${r(ky)} ${r(bx)} ${r(by)}M${r(cx2)} ${r(cy2)}Q${r(lx)} ${r(ly)} ${r(dx2)} ${r(dy2)}" fill="none" stroke="${c.palmDeep}" stroke-width="${tw}" stroke-linecap="round"/>`;
  }
  return s;
}

/* ---------- the art ---------- */

// The square a corner's spray or plume is drawn in: the size asked, but no more than 0.3 of the
// card's short side (12 to 44 mm).
const sprayRoom = (w, h, size) => Math.min(size, clamp(Math.min(w, h) * 0.3, 12, 44));

const art = {
  // Rainbow arches and small rising suns in a half-drop (favor-tag backs, photo placeholders).
  defs(o) {
    const c = inks(o);
    const T = 18;
    const dot = (x, y, rr) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="${c.band}"/>`;
    const tile = rainbow(4.5, 7.5, 3.2, o) + sun(13.5, 16.5, 1.2, o, { rays: 9, reach: 1.75, horizon: 1.7 }) +
      dot(13.5, 5.5, 0.38) + dot(4.5, 14.5, 0.38);
    return `<pattern id="boho-suns-${o.stock || "x"}" width="${T}" height="${T}" patternUnits="userSpaceOnUse">${tile}</pattern>`;
  },

  // Bottom corners: a dried spray fanning out of the corner, tied with twine. Top corners on the
  // arch: a pampas plume growing along the arch's shoulder toward the crown, with a palm spear at
  // its foot when there is room.
  corner(w, h, size, which, o) {
    const { m } = marginsFor(w, h);
    const s = sprayRoom(w, h, size);
    const right = which === "tr" || which === "br";
    const bottom = which === "bl" || which === "br";
    const seed = { tl: 3, tr: 5, bl: 7, br: 11 }[which] + Math.round(s);
    if (!bottom && o.card === "arch") {
      // the plume follows the arch line, from low on the shoulder toward the crown, as far as it
      // stays inside the corner square; nothing when too little fits
      const a = archOf(w, h, m);
      const rad = a.R;
      const [cx, cy] = right ? a.right : a.left;
      const W = clamp(s * 0.12, 1.2, 4.2);
      const lim = s - W - 0.6;
      const ax = right ? w - cx : cx;
      const lo = 180 + Math.asin(clamp((cy - lim) / rad, -1, 1)) / DEG;
      const hi = Math.min(270, 180 + Math.acos(clamp((ax - lim) / rad, -1, 1)) / DEG);
      const span = (hi - lo) * DEG * rad;
      if (span < 12) return "";
      const inset = W * 1.3;
      const stem = arcStem(cx, cy, rad - inset, right ? 540 - lo : lo, right ? 540 - hi : hi);
      let out = "";
      if (span >= 26) {
        // a palm spear from the plume's foot, leaning in off the arch, kept inside the square
        const [bx, by] = stem.at(0.02);
        const deg = stem.dir(0) + (right ? -24 : 24);
        let L = span * 0.42;
        const inSquare = (len) => {
          const ex = bx + Math.cos(deg * DEG) * len;
          const ey = by + Math.sin(deg * DEG) * len;
          return (right ? w - ex : ex) <= lim && ey <= lim && ey >= m;
        };
        while (L > 4 && !inSquare(L * 1.12)) L *= 0.9;
        if (L > 4) out += spear(bx, by, deg, L * 0.12, L, W * 0.75, o, { seed });
      }
      return out + pampas(stem, W, o, { seed, bare: 0.22 });
    }
    const b = m + 1.6;
    const H = (s - b - 0.6) / 1.17;
    // too small to read as a spray on this card: leave the corner empty
    if (H < Math.max(6, Math.min(w, h) * 0.06)) return "";
    return spray(right ? w - b : b, bottom ? h - b : b, H, right ? -1 : 1, bottom ? -1 : 1, o, seed);
  },

  // The corner's ornament never grows past sprayRoom, so the text keeps out of that square only:
  // the welcome banner asks for 52 at the bottom right and drew a 44 spray, and its 8 more
  // squeezed a long groom's name, low on the banner, to half the bride's size.
  cornerSize(w, h, size) {
    return sprayRoom(w, h, size);
  },

  // A terracotta hairline arch, lined inside with a sand band (the sun arch), and a small rising
  // sun on the crown.
  frame(w, h, margin, o) {
    const c = inks(o);
    const sw = r(clamp(margin * 0.035, 0.16, 0.3));
    if (o.card !== "arch") return `<path d="${o.shape(margin, margin, w - 2 * margin, h - 2 * margin)}" fill="none" stroke="${o.line}" stroke-width="${sw}"/>`;
    const g = clamp(Math.min(w, h) * 0.012, 0.7, 1.6);
    const bw = clamp(Math.min(w, h) * 0.006, 0.35, 0.9);
    let s = `<path d="${archFrame(w, h, margin, o)}" fill="none" stroke="${o.line}" stroke-width="${sw}"/>`;
    s += `<path d="${archFrame(w, h, margin, o, g + bw / 2)}" fill="none" stroke="${c.band}" stroke-width="${r(bw)}"/>`;
    if (w >= 40) {
      const R = clamp(Math.min(w, h) * 0.018, 1, 2.6);
      s += `<rect x="${r(w / 2 - R * 2)}" y="${r(margin - R * 1.9)}" width="${r(R * 4)}" height="${r(R * 1.9)}" fill="${o.paper}"/>`;
      s += sun(w / 2, margin, R, o, { rays: 9, reach: 1.75, horizon: 0 });
    }
    return s;
  },

  // Fine terracotta lines tapering in from each side to a small rising sun.
  divider(cx, cy, half, o) {
    const R = clamp(half * 0.09, 0.9, 1.5);
    const gap = R * 2.2;
    const len = Math.max(4, half - gap);
    const c = inks(o);
    const taper = (dir) => {
      const x0 = cx + dir * gap;
      const x1 = cx + dir * (gap + len);
      return `<path d="M${r(x0)} ${r(cy + 0.5 - 0.17)}L${r(x1)} ${r(cy + 0.5)}L${r(x0)} ${r(cy + 0.5 + 0.17)}Z" fill="${o.line}"/>` +
        `<circle cx="${r(x1 + dir * 1.1)}" cy="${r(cy + 0.5)}" r=".32" fill="${c.band}"/>`;
    };
    return taper(-1) + taper(1) + sun(cx, cy + 0.5, R, o, { rays: 9, reach: 1.75, horizon: 0 });
  },

  // The sun arch: a terracotta and sand arch over a rising sun on its horizon, with a pampas plume,
  // a palm spear and a fan palm peeking out from behind it. A plain rising sun when small, and a
  // tiny full sun as the calendar's day mark.
  motif(cx, cy, size, o) {
    if (size < 5) return sun(cx, cy, size * 0.22, o, { full: true, rays: 10, reach: 1.8 });
    if (size < 12) return sun(cx, cy + size * 0.18, size * 0.26, o, { rays: 11, reach: 1.75, horizon: 1.7 });
    const hy = cy + size * 0.22;
    const R = size * 0.3;
    let s = "";
    // everything grows from the arch's centre, behind it, like rays, and the heads overlap
    const ray = (a, len, bend) => {
      const t = a * DEG;
      const ex = cx + Math.cos(t) * len;
      const ey = hy + Math.sin(t) * len;
      return cubic([cx, hy], [cx + Math.cos((a + bend) * DEG) * len * 0.4, hy + Math.sin((a + bend) * DEG) * len * 0.4], [ex - Math.cos(t) * len * 0.3, ey - Math.sin(t) * len * 0.3], [ex, ey]);
    };
    s += fanPalm(cx, hy, -42, R * 0.92, size * 0.25, 118, o, { n: 11 });
    s += pampas(ray(-70, size * 0.6, -6), size * 0.075, o, { seed: 8, bare: 0.5 });
    s += spear(cx, hy, -101, R * 0.55, size * 0.5, size * 0.11, o, { seed: 2 });
    s += pampas(ray(-128, size * 0.68, 10), size * 0.09, o, { seed: 4, bare: 0.44 });
    s += sunArch(cx, hy, R, o) + `<path d="M${r(cx - size * 0.48)} ${r(hy)}H${r(cx + size * 0.48)}" stroke="${o.line}" stroke-width="${r(clamp(size * 0.008, 0.14, 0.3))}" stroke-linecap="round"/>`;
    return s;
  },

  // The initials in an arch lined with a sand band, a small rising sun at its foot, and a pampas
  // plume and a fan palm peeking out from behind its sides.
  monogram(cx, cy, size, initials, o) {
    const H = size;
    const aw = H * 0.52;
    const ah = H * 0.72;
    const x = cx - aw / 2;
    const y = cy - ah / 2 - H * 0.04;
    const sw = r(clamp(H * 0.009, 0.14, 0.26));
    const c = inks(o);
    const shape = (g) => o.shape(x + g, y + g, aw - 2 * g, ah - 2 * g);
    let s = "";
    const by = y + ah * 0.92;
    s += fanPalm(x + aw * 0.62, y + ah * 0.84, -28, H * 0.3, H * 0.19, 112, o, { n: 9 });
    s += pampas(cubic([x + aw * 0.3, by], [x + aw * 0.05, by - ah * 0.2], [x - H * 0.14, y + ah * 0.5], [x - H * 0.15, y + ah * 0.1]), H * 0.065, o, { seed: 9, bare: 0.3 });
    s += `<path d="${shape(0)}" fill="${o.paper}" stroke="${o.line}" stroke-width="${sw}"/>`;
    s += `<path d="${shape(H * 0.03)}" fill="none" stroke="${c.band}" stroke-width="${r(H * 0.018)}"/>`;
    const fs = r(H * 0.2);
    const base = r(cy + H * 0.04);
    const t = (tx, ch) => `<text x="${r(tx)}" y="${base}" text-anchor="middle" font-family="${DISPLAY}" font-size="${fs}" font-weight="500" fill="${o.names}">${ch}</text>`;
    s += t(cx - aw * 0.22, initials[0]) + t(cx + aw * 0.22, initials[1]);
    s += `<circle cx="${r(cx)}" cy="${r(cy - H * 0.025)}" r="${r(H * 0.012)}" fill="${c.sun}"/>`;
    s += sun(cx, y + ah - H * 0.07, H * 0.045, o, { rays: 9, reach: 1.8, horizon: 2.6 });
    return s;
  },

  // The small suns and arches filling the rect, drawn smaller on small areas.
  pattern(x, y, w, h, opacity, o) {
    const k = clamp(Math.min(w, h) / 100, 0.45, 1.4);
    const fill = `url(#boho-suns-${o.stock || "x"})`;
    return `<g opacity="${r(Math.min(1, opacity) * 0.5)}" transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="${fill}"/></g>`;
  },

  // A sand band around the photo in its own shape; larger windows also get a terracotta hairline
  // outside it. Every line stays within 1.6 mm of the window (the favor-tag back's paper panel is
  // that much larger than its window), and a paper mat fills the gap between the band and the
  // hairline, so nothing behind them shows between the two lines.
  photoFrame(x, y, w, h, o) {
    const c = inks(o);
    const g = 0.75;
    const bw = r(clamp(Math.min(w, h) * 0.011, 0.35, 0.7));
    const at = (k) => o.shape(x - g * k, y - g * k, w + 2 * g * k, h + 2 * g * k);
    let s = "";
    if (Math.min(w, h) >= 30) {
      s += `<path d="${at(1.5)}" fill="none" stroke="${o.paper}" stroke-width="${r(g * 1.2)}"/>`;
      s += `<path d="${at(1.95)}" fill="none" stroke="${o.line}" stroke-width=".2"/>`;
    }
    return s + `<path d="${at(1)}" fill="none" stroke="${c.band}" stroke-width="${bw}"/>`;
  },
};

export default withArtDefaults(art);
