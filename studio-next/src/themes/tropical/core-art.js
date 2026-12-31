// Pure ES module: usable from Node and the browser.
// Tropical Bali: tokens and art for the core pieces. Lush and elegant: deep green monstera and
// palm leaves with fine vein lines, white frangipani (plumeria) with a warm gold centre, and a
// beaded gold border inspired by the canang sari offerings, all on a notched ticket card. Drawn
// here as original paths:
//   monstera   a heart-shaped blade cut into lobes by curved slits, with a few holes by the
//              midrib, its two halves in two greens, and fine lateral veins;
//   palm       a coconut-palm frond: a curved rachis with narrow leaflets, longest mid-frond;
//   frangipani five obovate petals in a pinwheel, each overlapping the next, a gold eye fading
//              out along the petals (one shape in <defs>, placed with <use>).
// The corner sprays grow out of the card's notches: a frangipani sits in the notch, cradled by
// the frame's concave arc, and the leaves fan out behind it along the two edges.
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
    paper: "#F7F4EC",
    ink: "#1F3B2C",
    names: "#1F3B2C",
    accent: "#2F6B4F",
    accent2: "#E8C77A",
    // kickers: a bronze gold, so the gold reaches the type (5.4:1 on cream)
    muted: "#7D5F24",
    // functional rules (writing lines, the calendar rule): a deeper gold than accent2
    line: "#B08D45",
    // the small capital labels: a deep green, 6.9:1 on cream
    label: "#2A5E46",
    // the small script lines in Dancing Script: the accent green, 5.7:1 on cream
    script: "#2F6B4F",
  },
  fonts: {
    display: "Tropical Display, Georgia, serif",
    serif: "Cormorant Garamond, Georgia, serif",
    sans: "Tropical Sans, system-ui, sans-serif",
    script: "Tropical Script, cursive",
  },
  card: "ticket",
  stocks: [
    { id: "cream", label: "Cream card", color: "#F7F4EC", labelColor: "#2A5E46", scriptColor: "#2F6B4F" },
    { id: "white", label: "White card", color: "#FFFFFF", labelColor: "#2A5E46", scriptColor: "#2F6B4F" },
    { id: "jungle", label: "Jungle green card", color: "#1F3B2C", labelColor: "#E8C77A", scriptColor: "#E8C77A",
      ink: "#F7F4EC", names: "#F7F4EC", accent: "#E8C77A", accent2: "#C9A75E", muted: "#D9C08A", line: "#C9A75E" },
  ],
  // Marcellus capitals for the names, Cormorant Garamond for the text, Raleway kickers widely
  // tracked with lining figures (its default figures are old-style), Dancing Script for the titles.
  type: {
    kicker: { weight: 600, track: 0.26, nums: "lining-nums" },
    label: { weight: 700, track: 0.18, nums: "lining-nums" },
    names: { weight: 400, track: 0.06 },
    fullname: { weight: 400, track: 0.02 },
    amp: { weight: 600 },
    title: { weight: 600 },
    script: { weight: 500 },
    body: { weight: 500 },
    detail: { weight: 600 },
    small: { weight: 500 },
    // dates, times and table numbers in Cormorant's lining figures: Marcellus' 1 is a capital I
    // ("11" reads as Roman II) and its 0 a capital O ("Pukul O7.OO")
    date: { font: "serif", weight: 500, track: 0.02, nums: "lining-nums" },
    bigdate: { font: "serif", weight: 500 },
    number: { font: "serif", weight: 500 },
    // Marcellus has one upright weight: the calendar's month stands upright at it
    calMonth: { italic: false, weight: 400 },
  },
  // Widths measured in Chromium from the theme's own font files, every character by style and
  // weight (widths.js, written by scripts/font-widths.mjs).
  metrics: fittedMetrics(widths),
  emblem: 28,
};

const DISPLAY = tokens.fonts.display;
const SCRIPT = tokens.fonts.script;

/* ---------- colour ---------- */

// The colours the plants draw in on a stock: two greens for the leaf halves, a vein colour, the
// frangipani's petals, edge and eye, and the canang gold.
function inks(o) {
  if (o.dark) {
    return {
      leaf: "#3F7A5A",
      leaf2: "#4E8A68",
      vein: mix("#4E8A68", "#F7F4EC", 0.45),
      palm: "#46825F",
      petal: o.ink,
      petalEdge: mix(o.paper, o.ink, 0.45),
      crease: mix(o.accent, o.ink, 0.3),
      gold: o.accent,
      bead: o.accent,
      goldDeep: o.accent2,
      under: o.paper,
    };
  }
  return {
    leaf: o.accent,
    leaf2: mix(o.accent, "#5E9873", 0.42),
    vein: mix(mix(o.accent, "#5E9873", 0.42), o.paper, 0.5),
    palm: mix(o.accent, "#3E7D5C", 0.5),
    petal: "#FFFFFF",
    petalEdge: mix(o.accent, o.paper, 0.45),
    crease: mix(o.accent2, o.line, 0.5),
    gold: o.accent2,
    // the beads: the gold deepened a little, so they hold on cream and white
    bead: mix(o.accent2, o.line, 0.45),
    goldDeep: o.line,
    under: o.paper,
  };
}

/* ---------- drawing helpers ---------- */

// A small seeded random, so every spray is a little different but prints the same every time.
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

// Points along an open Catmull-Rom curve through pts, `per` samples per span.
function sampleCurve(pts, per = 8) {
  const n = pts.length;
  const P = (i) => pts[clamp(i, 0, n - 1)];
  const out = [];
  for (let i = 0; i < n - 1; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[n - 1]);
  return out;
}
// Cumulative lengths of a polyline, and the point at a fraction of its length.
function along(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = acc[acc.length - 1];
  const at = (f) => {
    const d = clamp(f, 0, 1) * L;
    let i = 1;
    while (i < acc.length - 1 && acc[i] < d) i++;
    const t = (d - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, i];
  };
  return { acc, L, at };
}

// A placement: unit coordinates (x along the leaf, y across it) to mm, with a bend along y.
function placer(x0, y0, len, deg, bend = 0, flip = 1) {
  const c = Math.cos(deg * DEG);
  const s = Math.sin(deg * DEG);
  return (x, y) => {
    const yy = (y * flip + bend * x * x) * len;
    const xx = x * len;
    return [x0 + xx * c - yy * s, y0 + xx * s + yy * c];
  };
}
const pt = (p) => `${r(p[0])} ${r(p[1])}`;
const poly = (pts) => `M${pt(pts[0])}` + pts.slice(1).map((p) => `L${pt(p)}`).join("") + "Z";

/* ---------- the monstera leaf ---------- */

// One half of the blade's margin, from the tip (1, 0) back to the sinus by the petiole (0, 0),
// on the +y side: heart-shaped, widest a little below the middle, the basal lobe reaching back.
const MARGIN = [[1, 0], [0.95, 0.12], [0.86, 0.25], [0.73, 0.36], [0.57, 0.43], [0.4, 0.45], [0.23, 0.42], [0.09, 0.33], [-0.02, 0.21], [-0.06, 0.1], [-0.03, 0.035], [0.03, 0]];
const MARGIN_PTS = sampleCurve(MARGIN, 10);

/**
 * A monstera blade's two halves as unit-coordinate outlines (with their holes), and its veins.
 * slits: the number of cuts on each side; holes: whether the inner row of holes is cut.
 */
function monsteraUnit(slits = 5, holes = true, seed = 1) {
  const rand = rng(seed);
  const halves = [];
  const veins = [];
  for (const sgn of [1, -1]) {
    const m = along(MARGIN_PTS);
    // the cuts, spaced along the margin between the tip and the basal lobe
    const cuts = [];
    for (let k = 0; k < slits; k++) {
      const f = 0.16 + (0.66 * (k + 0.5)) / slits + (rand() - 0.5) * 0.03;
      const [px, py] = m.at(f);
      // the cut runs in toward the midrib, leaning back toward the base, and stops short of it
      const mx = Math.max(0.06, px - 0.16 - 0.08 * (py / 0.45));
      const depth = 0.62 + rand() * 0.1 - (f > 0.7 ? 0.08 : 0);
      const qx = px + (mx - px) * depth;
      const qy = py * (1 - depth);
      const gw = 0.016 + 0.006 * rand();
      cuts.push({ f, p: [px, py], q: [qx, qy], gw });
    }
    // walk the margin from the tip to the sinus, cutting in at each slit
    let last = 0;
    const seg = (f0, f1) => {
      const a = m.at(f0);
      const b = m.at(f1);
      const pts = [[a[0], a[1]]];
      for (let i = a[2]; i < b[2]; i++) pts.push(MARGIN_PTS[i]);
      pts.push([b[0], b[1]]);
      return pts;
    };
    const outline = [];
    for (const c of cuts) {
      outline.push(...seg(last, c.f - c.gw));
      const a = m.at(c.f - c.gw);
      const b = m.at(c.f + c.gw);
      // the slit: in along a gentle curve to a rounded end, and back out
      const n = 8;
      const inner = [];
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const bow = Math.sin(t * Math.PI) * 0.025;
        inner.push([a[0] + (c.q[0] - a[0]) * t + bow, a[1] + (c.q[1] - a[1]) * t]);
      }
      const back = [];
      for (let i = n - 1; i >= 1; i--) {
        const t = i / n;
        const bow = Math.sin(t * Math.PI) * 0.025;
        back.push([b[0] + (c.q[0] - b[0]) * t + bow + 0.012 * (1 - t), b[1] + (c.q[1] - b[1]) * t]);
      }
      outline.push(...inner, ...back);
      last = c.f + c.gw;
    }
    outline.push(...seg(last, 1));
    // close along the midrib, back to the tip
    outline.push([0.03, 0], [0.5, 0], [1, 0]);
    const pts = outline.map(([x, y]) => [x, y * sgn]);
    // the inner row of holes: small ovals between the slits, near the midrib
    const hl = [];
    if (holes) {
      for (let k = 0; k < cuts.length - 1; k++) {
        if (k % 2 === 1 && rand() < 0.6) continue;
        const a = cuts[k].q;
        const b = cuts[k + 1].q;
        const cx = (a[0] + b[0]) / 2 - 0.02;
        const cy = ((a[1] + b[1]) / 2) * 0.62;
        const len = Math.max(0.03, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.32);
        const ang = Math.atan2(cuts[k].p[1] - cuts[k].q[1], cuts[k].p[0] - cuts[k].q[0]);
        const oval = [];
        for (let i = 0; i < 12; i++) {
          const t = (i / 12) * Math.PI * 2;
          const ex = Math.cos(t) * len;
          const ey = Math.sin(t) * len * 0.36;
          oval.push([cx + ex * Math.cos(ang) - ey * Math.sin(ang), (cy + ex * Math.sin(ang) + ey * Math.cos(ang))]);
        }
        hl.push(oval.map(([x, y]) => [x, y * sgn]));
      }
    }
    // lateral veins: from the midrib out into the middle of each lobe
    const lobes = [0, ...cuts.map((c) => c.f), 0.97];
    for (let k = 1; k < lobes.length - 1; k++) {
      const f = (lobes[k] + lobes[k + 1]) / 2;
      const [px, py] = m.at(f);
      const mx = Math.max(0.05, px - 0.2 - 0.1 * (py / 0.45));
      veins.push([[mx, 0], [mx + (px - mx) * 0.45, py * 0.5 * sgn], [mx + (px - mx) * 0.9, py * 0.88 * sgn]]);
    }
    halves.push({ pts, holes: hl });
  }
  return { halves, veins };
}

const MONSTERA = [monsteraUnit(5, true, 3), monsteraUnit(4, true, 8), monsteraUnit(3, false, 5)];

/**
 * A monstera leaf: petiole end at (x, y), len long, pointing at deg. bend curves it; flip mirrors
 * it (which half is the lighter green). v picks the cut pattern (0: five cuts a side, 1: four,
 * 2: three and no holes, for small leaves). stem: how long a petiole to draw, as a share of len.
 */
function monstera(x, y, len, deg, o, { bend = 0, flip = 1, v = 0, stem = 0.18, under = true } = {}) {
  const c = inks(o);
  const u = MONSTERA[len < 7 ? 2 : v];
  // the blade starts a little past the petiole end
  const T0 = placer(x, y, len, deg, bend, flip);
  const T = (px, py) => T0(px * (1 - stem) + stem, py * (1 - stem));
  let s = "";
  const sw = r(clamp(len * 0.006, 0.05, 0.16));
  // the petiole: a thin tapered stalk
  if (stem > 0) {
    const a = T0(0, 0);
    const b = T0(stem + 0.02, 0);
    s += `<path d="M${pt(a)}L${pt(b)}" stroke="${c.leaf}" stroke-width="${r(clamp(len * 0.022, 0.18, 0.7))}" stroke-linecap="round" fill="none"/>`;
  }
  const paths = u.halves.map((hf) => poly(hf.pts.map(([px, py]) => T(px, py))) + hf.holes.map((hl) => poly(hl.map(([px, py]) => T(px, py)))).join(""));
  if (under) s += `<path d="${paths.join("")}" fill="${c.under}" fill-rule="evenodd"/>`;
  // the two halves in two greens: the lighter one catches the light
  s += `<path d="${paths[0]}" fill="${flip > 0 ? c.leaf2 : c.leaf}" fill-rule="evenodd"/>`;
  s += `<path d="${paths[1]}" fill="${flip > 0 ? c.leaf : c.leaf2}" fill-rule="evenodd"/>`;
  if (len >= 6) {
    // the midrib and the fine lateral veins
    s += `<path d="M${pt(T(0.03, 0))}Q${pt(T(0.5, 0.004))} ${pt(T(0.95, 0))}" stroke="${c.vein}" stroke-width="${r(sw * 1.5)}" stroke-linecap="round" fill="none"/>`;
    s += `<path d="${u.veins.map(([a, b, e]) => `M${pt(T(...a))}Q${pt(T(...b))} ${pt(T(...e))}`).join("")}" stroke="${c.vein}" stroke-width="${sw}" stroke-linecap="round" fill="none" stroke-opacity=".85"/>`;
  }
  return s;
}
// How far a monstera leaf reaches: its outline points, in mm.
function monsteraReach(x, y, len, deg, { bend = 0, flip = 1, stem = 0.18 } = {}) {
  const T0 = placer(x, y, len, deg, bend, flip);
  const T = (px, py) => T0(px * (1 - stem) + stem, py * (1 - stem));
  return MARGIN.flatMap(([px, py]) => [T(px, py), T(px, -py)]);
}

/* ---------- the palm frond ---------- */

/**
 * A coconut-palm frond: the rachis from (x, y), len long, toward deg, bending by bend; narrow
 * leaflets on both sides, angled toward the tip, longest a little past the middle. n: leaflet
 * pairs. Returns { svg, pts } (pts: how far it reaches).
 */
function palm(x, y, len, deg, o, { bend = 0.12, n = 14, spread = 0.36, droop = 0.5, under = true } = {}) {
  const c = inks(o);
  const T = placer(x, y, len, deg, bend);
  const rach = (u) => T(u, 0);
  const dir = (u) => {
    const a = rach(Math.max(0, u - 0.01));
    const b = rach(Math.min(1, u + 0.01));
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  const leaflets = [];
  const reach = [];
  for (let i = 0; i < n; i++) {
    const u = 0.12 + (0.86 * i) / (n - 1);
    const L = len * spread * Math.pow(Math.sin(Math.PI * clamp(0.2 + u * 0.82, 0, 1)), 0.8) * (1 - 0.25 * u) + len * 0.04;
    const a0 = dir(u);
    for (const sgn of [1, -1]) {
      // the leaflets lean toward the tip, more so near it, and droop a little
      const ang = a0 + sgn * (62 - 30 * u) * DEG;
      const base = rach(u);
      const tip = [base[0] + Math.cos(ang) * L, base[1] + Math.sin(ang) * L];
      // the droop: the leaflet's midline bows away from the frond's upper side
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      const bow = L * 0.1 * droop * sgn;
      const mid = [(base[0] + tip[0]) / 2 + nx * bow, (base[1] + tip[1]) / 2 + ny * bow];
      const wv = Math.max(0.12, L * 0.075);
      const a = [mid[0] + nx * wv, mid[1] + ny * wv];
      const b = [mid[0] - nx * wv, mid[1] - ny * wv];
      leaflets.push(`M${pt(base)}Q${pt(a)} ${pt(tip)}Q${pt(b)} ${pt(base)}Z`);
      reach.push(tip, a, b);
    }
  }
  const sw = r(clamp(len * 0.012, 0.12, 0.45));
  const rpts = [];
  for (let i = 0; i <= 10; i++) rpts.push(rach(i / 10));
  reach.push(...rpts);
  const rd = `M${pt(rpts[0])}` + rpts.slice(1).map((p) => `L${pt(p)}`).join("");
  let svg = "";
  if (under) svg += `<path d="${leaflets.join("")}" fill="${c.under}"/>`;
  svg += `<path d="${leaflets.join("")}" fill="${c.palm}"/>`;
  svg += `<path d="${rd}" stroke="${c.palm}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`;
  svg += `<path d="${rd}" stroke="${c.vein}" stroke-width="${r(sw * 0.35)}" stroke-linecap="round" fill="none" stroke-opacity=".7"/>`;
  return { svg, pts: reach };
}

/* ---------- the frangipani ---------- */

// One petal in unit coordinates, from the centre out along +x to radius 1: obovate with a broad
// rounded tip, its leading edge fuller than its trailing one, so five of them make a pinwheel.
const PETAL = "M.04 .03C.16 .2 .46 .5 .78 .47C1.02 .44 1.08 .12 .98 -.06C.88 -.26 .52 -.3 .3 -.2C.18 -.14 .08 -.06 .04 .03Z";
const petalAt = (i) => `<path d="${PETAL}" transform="rotate(${i * 72 - 90})"/>`;
// the crease down each petal
const CREASE = "M.2 .02Q.45 .07 .68 .13";

// The flower's pieces in <defs>, in unit coordinates: petals, the gold eye and the creases. Two
// strengths of line: a fine one for large flowers, a firmer one for small ones.
function frangipaniDefs(o) {
  const c = inks(o);
  const id = `tropical-fr-${o.stock || "x"}`;
  const petals = [0, 1, 2, 3, 4].map(petalAt).join("");
  const creases = [0, 1, 2, 3, 4].map((i) => `<path d="${CREASE}" transform="rotate(${i * 72 - 90})"/>`).join("");
  const eye = `<radialGradient id="${id}-eye" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0" stop-color="${c.gold}"/><stop offset=".22" stop-color="${c.gold}"/>` +
    `<stop offset=".48" stop-color="${c.gold}" stop-opacity=".55"/><stop offset=".72" stop-color="${c.gold}" stop-opacity="0"/></radialGradient>` +
    `<clipPath id="${id}-clip">${petals}</clipPath>`;
  const flower = (k, sw) => `<g id="${id}${k}">` +
    `<g fill="${c.petal}" stroke="${c.petalEdge}" stroke-width="${sw}" stroke-linejoin="round">${petals}</g>` +
    `<circle r=".8" fill="url(#${id}-eye)" clip-path="url(#${id}-clip)"/>` +
    `<g fill="none" stroke="${c.crease}" stroke-width="${r3(sw * 0.8)}" stroke-linecap="round" stroke-opacity=".5">${creases}</g>` +
    `<circle r=".06" fill="${c.goldDeep}" fill-opacity=".5"/></g>`;
  return eye + flower("", 0.028) + flower("s", 0.06);
}
// A frangipani at (x, y), rad in radius, turned deg (mirrored when flip < 0).
function frangipani(x, y, rad, deg, o, flip = 1) {
  const id = `tropical-fr-${o.stock || "x"}${rad < 2.6 ? "s" : ""}`;
  return `<use href="#${id}" transform="translate(${r(x)} ${r(y)}) rotate(${r(deg)}) scale(${r3(rad * flip)} ${r3(rad)})"/>`;
}

/* ---------- the canang dots ---------- */

// A beaded row along a path: gold dots with a small green dot between each pair.
function beads(d, step, big, small, o) {
  const c = inks(o);
  return `<path d="${d}" fill="none" stroke="${c.bead}" stroke-width="${r(big * 2)}" stroke-linecap="round" stroke-dasharray="0 ${r(step)}"/>` +
    `<path d="${d}" fill="none" stroke="${o.dark ? c.leaf2 : o.accent}" stroke-width="${r(small * 2)}" stroke-linecap="round" stroke-dasharray="0 ${r(step)}" stroke-dashoffset="${r(-step / 2)}"/>`;
}

// The ticket outline with notches of radius k, as tokens.js draws it.
function ticketD(x, y, w, h, k) {
  return `M${r(x + k)} ${r(y)}H${r(x + w - k)}A${r(k)} ${r(k)} 0 0 0 ${r(x + w)} ${r(y + k)}V${r(y + h - k)}` +
    `A${r(k)} ${r(k)} 0 0 0 ${r(x + w - k)} ${r(y + h)}H${r(x + k)}A${r(k)} ${r(k)} 0 0 0 ${r(x)} ${r(y + h - k)}V${r(y + k)}A${r(k)} ${r(k)} 0 0 0 ${r(x + k)} ${r(y)}Z`;
}
// The engine's notch radius for a frame box W x H (tokens.js, shapePath "ticket").
const notchOf = (W, H) => Math.max(2.5, Math.min(9, Math.min(W, H) * 0.09));

// Where a corner's frangipani sits: inside the notch, clear of its arc and of the trim.
function notchSeat(w, h) {
  const { m } = marginsFor(w, h);
  const k = notchOf(w - 2 * m, h - 2 * m);
  const gap = clamp(k * 0.1, 0.45, 0.9);
  const clear = clamp(Math.min(w, h) * 0.03, 1.5, 2.6);
  // the petals reach about 1.08 of the flower's radius
  const a = Math.max(0, (k - gap - m + clear) / (1 + Math.SQRT2));
  const rad = Math.max(1, Math.min(k - gap - a * Math.SQRT2, m + a - clear) / 1.1);
  return { m, k, a, rad, at: m + a, clear };
}

/* ---------- the corner sprays ---------- */

/**
 * A spray in the size x size square at a corner, composed for the top-left in (u, v): mm from the
 * corner along the top edge and down the side. The frangipani sits in the notch; the leaves grow
 * out from behind it and are scaled about it to stay inside the square. Mirrored to its corner.
 */
function spray(w, h, size, which, o) {
  const right = which === "tr" || which === "br";
  const bottom = which === "bl" || which === "br";
  const seat = notchSeat(w, h);
  // modest corners: never more than about 0.3 of the short side, nor 42 mm
  const s = Math.min(size, Math.min(w, h) * 0.3, 42);
  const A = seat.at;
  const room = s - A;
  // the notch's flower, smaller in small sprays
  const fr = Math.min(seat.rad, s * 0.16, room * 0.7);
  if (s < 7 || fr < 1) return "";
  // the spray alternates which edge carries the monstera, so opposite corners differ
  const swap = which === "tr" || which === "bl";
  // angles measured from the top edge (0) to the side (90); swapped corners mirror them
  const ang = (deg) => (swap ? 90 - deg : deg);
  const fl = swap ? -1 : 1;
  const back = [];
  const reach = [];
  const add = (svg, pts) => {
    back.push(svg);
    reach.push(...pts);
  };
  const leaf = (deg, len, opts) => add(monstera(A, A, len, ang(deg), o, opts), monsteraReach(A, A, len, ang(deg), opts));
  if (s >= 22) {
    // a small monstera behind, a palm frond down one edge, a large monstera along the other
    leaf(50, room * 0.62, { bend: 0.06 * fl, flip: -fl, v: 1 });
    const p = palm(A, A, room * 1.08, ang(72), o, { bend: 0.1 * fl, n: room > 24 ? 13 : 10, spread: 0.27 });
    add(p.svg, p.pts);
    leaf(24, room * 0.98, { bend: -0.05 * fl, flip: fl, v: 0 });
  } else {
    // a small monstera and a short frond
    const p = palm(A, A, room * 1.05, ang(68), o, { bend: 0.08 * fl, n: 8, spread: 0.3 });
    add(p.svg, p.pts);
    leaf(24, room * 0.98, { flip: fl, v: 2 });
  }
  // scale the leaves about the flower so they stay inside the square and clear of the trim
  const inner = s - Math.max(1, s * 0.03);
  let k = 1;
  for (const [x, y] of reach) {
    if (x > inner) k = Math.min(k, (inner - A) / (x - A));
    if (y > inner) k = Math.min(k, (inner - A) / (y - A));
    if (x < seat.clear) k = Math.min(k, (A - seat.clear) / (A - x));
    if (y < seat.clear) k = Math.min(k, (A - seat.clear) / (A - y));
  }
  k = Math.max(0.2, k);
  let svg = `<g transform="translate(${r3(A)} ${r3(A)}) scale(${r3(k)}) translate(${r3(-A)} ${r3(-A)})">${back.join("")}</g>`;
  // the flowers in front: the notch's frangipani, and in larger sprays a second, smaller one
  // tucked against it along the monstera
  if (s >= 30) {
    const r2f = fr * 0.6;
    const d = fr + r2f * 0.5;
    const a2 = ang(36) * DEG;
    svg += frangipani(A + Math.cos(a2) * d, A + Math.sin(a2) * d, r2f, swap ? 200 : 10, o, fl);
  }
  svg += frangipani(A, A, fr, swap ? 160 : 30, o, fl);
  const mx = right ? `translate(${r(w)} 0) scale(-1 1) ` : "";
  const my = bottom ? `translate(0 ${r(h)}) scale(1 -1) ` : "";
  return `<g transform="${mx}${my}">${svg}</g>`;
}

/* ---------- the art ---------- */

const art = {
  // The frangipani, and the tossed tropical print for the favor-tag backs.
  defs(o) {
    const c = inks(o);
    // a 34 mm tile of tossed leaves and flowers, every piece turned its own way so the repeat
    // doesn't read as a grid; drawn again a tile away on each side, so pieces that cross an edge
    // carry on seamlessly into the next tile
    const T = 34;
    const p = { ...o };
    const once = monstera(3, 5, 9, 32, p, { under: false, v: 2, stem: 0.12 }) +
      monstera(31, 21, 8.5, 208, p, { under: false, v: 2, flip: -1, stem: 0.12 }) +
      monstera(13, 31, 7, -58, p, { under: false, v: 2, stem: 0.12 }) +
      palm(24, 2.5, 10, 118, p, { n: 8, spread: 0.32, under: false, bend: -0.1 }).svg +
      palm(2, 22, 8.5, -18, p, { n: 7, spread: 0.32, under: false }).svg +
      frangipani(19.5, 15.5, 2.3, 20, p) + frangipani(7.5, 15, 1.7, 70, p, -1) + frangipani(27.5, 30, 1.9, 140, p) +
      [[14, 8, 0.34], [24.5, 24, 0.28], [4, 29.5, 0.28], [31.5, 8.5, 0.24], [20, 26.5, 0.2]].map(([x, y, rad]) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${c.bead}"/>`).join("");
    let tile = "";
    for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) tile += dx || dy ? `<g transform="translate(${dx} ${dy})">${once}</g>` : once;
    return frangipaniDefs(o) + `<pattern id="tropical-print-${o.stock || "x"}" width="${T}" height="${T}" patternUnits="userSpaceOnUse">${tile}</pattern>`;
  },

  // A spray in each corner: a frangipani in the notch with monstera and palm leaves behind it.
  corner(w, h, size, which, o) {
    return spray(w, h, size, which, o);
  },

  // The notched ticket outline in green, a beaded canang row of gold just inside it following the
  // notches, and a small frangipani in each notch.
  frame(w, h, margin, o) {
    const c = inks(o);
    const x = margin;
    const y = margin;
    const W = w - 2 * margin;
    const H = h - 2 * margin;
    const sm = Math.min(w, h);
    const sw = r(clamp(sm * 0.0022, 0.16, 0.3));
    let s = `<path d="${o.shape(x, y, W, H)}" fill="none" stroke="${o.dark ? c.leaf2 : o.accent}" stroke-width="${sw}"/>`;
    if (o.card !== "ticket") return s;
    const k = notchOf(W, H);
    // the beaded row, inset and concentric with the outline (its notches are k + inset)
    const ins = clamp(sm * 0.012, 0.9, 1.8);
    const step = clamp(sm * 0.016, 1.15, 2.4);
    const big = clamp(sm * 0.0026, 0.2, 0.36);
    s += beads(ticketD(x + ins, y + ins, W - 2 * ins, H - 2 * ins, k + ins), step, big, big * 0.5, o);
    // a fine second line just inside the beads
    const in2 = ins * 2;
    s += `<path d="${ticketD(x + in2, y + in2, W - 2 * in2, H - 2 * in2, k + in2)}" fill="none" stroke="${c.goldDeep}" stroke-width="${r(sw * 0.5)}" stroke-opacity=".7"/>`;
    // a small frangipani in each notch; a corner spray covers it with its own
    const seat = notchSeat(w, h);
    const fr = Math.min(seat.rad * 0.42, 2.4);
    for (const [px, py] of [[seat.at, seat.at], [w - seat.at, seat.at], [seat.at, h - seat.at], [w - seat.at, h - seat.at]]) {
      s += frangipani(px, py, fr, 30, o);
    }
    return s;
  },

  // A frangipani between two fine green rules that end in gold beads, a leaflet at each side.
  divider(cx, cy, half, o) {
    const c = inks(o);
    const R = clamp(half * 0.07, 1.1, 1.45);
    const gap = R * 1.9;
    const len = Math.max(2, half - gap);
    const sw = 0.18;
    const rule = (dir) => {
      const x0 = cx + dir * gap;
      const x1 = cx + dir * (gap + len);
      return `<path d="M${r(x0)} ${r(cy - sw / 2)}L${r(x1)} ${r(cy)}L${r(x0)} ${r(cy + sw / 2)}Z" fill="${o.dark ? c.leaf2 : o.accent}"/>` +
        `<circle cx="${r(x1 + dir * 0.8)}" cy="${r(cy)}" r=".32" fill="${c.bead}"/>` +
        `<circle cx="${r(x1 - dir * len * 0.33)}" cy="${r(cy)}" r=".22" fill="${c.bead}"/>`;
    };
    // a leaflet on each side of the flower, lying along the rule
    const leaflet = (dir) => {
      const b = [cx + dir * R * 0.6, cy];
      const t = [cx + dir * (R * 0.6 + R * 2.4), cy - R * 0.35];
      const w = R * 0.42;
      return `<path d="M${pt(b)}Q${pt([(b[0] + t[0]) / 2, cy - w - R * 0.1])} ${pt(t)}Q${pt([(b[0] + t[0]) / 2, cy + w * 0.6])} ${pt(b)}Z" fill="${o.dark ? c.leaf2 : c.leaf}"/>`;
    };
    return rule(-1) + rule(1) + leaflet(-1) + leaflet(1) + frangipani(cx, cy, R, 16, o);
  },

  // A frangipani on two spreading monstera leaves with palm leaflets behind; smaller, a
  // frangipani on a leaf pair; tiny, a frangipani alone.
  motif(cx, cy, size, o) {
    if (size < 5) return frangipani(cx, cy, size * 0.46, 20, o);
    if (size < 12) {
      return monstera(cx - size * 0.06, cy + size * 0.06, size * 0.5, 192, o, { under: false, v: 2, stem: 0.1, flip: -1 }) +
        monstera(cx + size * 0.06, cy + size * 0.06, size * 0.46, -14, o, { under: false, v: 2, stem: 0.1 }) +
        frangipani(cx, cy, size * 0.24, 20, o);
    }
    const S = size;
    return palm(cx - S * 0.04, cy, S * 0.46, -118, o, { n: 9, spread: 0.32, bend: -0.08, under: false }).svg +
      palm(cx + S * 0.04, cy, S * 0.42, -60, o, { n: 9, spread: 0.32, bend: 0.08, under: false }).svg +
      monstera(cx - S * 0.04, cy + S * 0.05, S * 0.5, 186, o, { v: 1, stem: 0.08, flip: -1, bend: 0.05 }) +
      monstera(cx + S * 0.04, cy + S * 0.05, S * 0.44, -8, o, { v: 1, stem: 0.08, bend: -0.05 }) +
      frangipani(cx + S * 0.16, cy + S * 0.13, S * 0.1, 200, o, -1) +
      frangipani(cx - S * 0.02, cy + S * 0.02, S * 0.17, 24, o);
  },

  // The initials in Marcellus with a Dancing Script "&", in a ring of canang beads, a frangipani
  // at its foot between two small monstera leaves.
  monogram(cx, cy, size, initials, o) {
    const c = inks(o);
    const H = size;
    const R = H * 0.4;
    const sw = r(clamp(H * 0.008, 0.14, 0.24));
    const ring = (rad) => `M${r(cx)} ${r(cy - rad)}A${r(rad)} ${r(rad)} 0 0 1 ${r(cx)} ${r(cy + rad)}A${r(rad)} ${r(rad)} 0 0 1 ${r(cx)} ${r(cy - rad)}Z`;
    const step = (2 * Math.PI * R) / Math.round((2 * Math.PI * R) / clamp(H * 0.055, 1, 2.2));
    let s = beads(ring(R), step, clamp(H * 0.009, 0.16, 0.34), clamp(H * 0.0045, 0.08, 0.17), o) +
      `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R - H * 0.05)}" fill="none" stroke="${o.dark ? c.leaf2 : o.accent}" stroke-width="${sw}"/>`;
    const fs = r(H * 0.25);
    const base = r(cy + H * 0.075);
    const t = (tx, ch) => `<text x="${r(tx)}" y="${base}" text-anchor="middle" font-family="${DISPLAY}" font-size="${fs}" fill="${o.names}">${ch}</text>`;
    s += t(cx - R * 0.44, initials[0]) + t(cx + R * 0.44, initials[1]);
    s += `<text x="${r(cx)}" y="${r(cy + H * 0.06)}" text-anchor="middle" font-family="${SCRIPT}" font-weight="600" font-size="${r(H * 0.17)}" fill="${o.accent}">&amp;</text>`;
    // at the foot: two small leaves and the flower over the ring
    const fy = cy + R;
    s += monstera(cx - H * 0.03, fy, H * 0.3, 168, o, { v: 2, stem: 0.08, flip: -1 }) +
      monstera(cx + H * 0.03, fy, H * 0.3, 12, o, { v: 2, stem: 0.08 }) +
      frangipani(cx, fy, H * 0.085, 18, o);
    return s;
  },

  // The tossed tropical print, drawn smaller on small areas.
  // A full-strength fill (the favor-tag backs) on the jungle stock draws stronger: at half strength
  // the cream flowers and green leaves mixed into the dark green read grey. The faint textures
  // behind text keep half strength.
  pattern(x, y, w, h, opacity, o) {
    const k = clamp(Math.min(w, h) / 80, 0.5, 1.3);
    const fill = `url(#tropical-print-${o.stock || "x"})`;
    const strength = o.dark && opacity >= 1 ? 0.78 : 0.5;
    return `<g opacity="${r(Math.min(1, opacity) * strength)}" transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="${fill}"/></g>`;
  },

  // A green hairline around the photo in its own (notched) shape; larger windows get a beaded
  // row just outside it, like the card's frame.
  photoFrame(x, y, w, h, o) {
    const c = inks(o);
    const g = 1.5;
    let s = `<path d="${o.shape(x - g, y - g, w + 2 * g, h + 2 * g)}" fill="none" stroke="${o.dark ? c.leaf2 : o.accent}" stroke-width=".22"/>`;
    if (Math.min(w, h) >= 45) {
      const q = g + 1.2;
      s += beads(o.shape(x - q, y - q, w + 2 * q, h + 2 * q), 2, 0.28, 0.13, o);
    }
    return s;
  },
};

export default withArtDefaults(art);
