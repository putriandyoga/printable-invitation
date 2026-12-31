// Pure ES module: usable from Node and the browser.
// Kawung Heritage: tokens and art for the core pieces, in the manner of a sogan batik (deep browns,
// soft gold, no indigo). Three motifs, all drawn here as original paths:
//   kawung   the four-petal palm-fruit flower, as a quiet grid (backs, banner, tag backs) and as the
//            small flower that marks frame corners, dividers and the monogram;
//   gunungan the mountain-shaped emblem of the wayang stage, with its gate and tree of life
//            (motif, monogram badge);
//   parang   the diagonal blade rows, kept to short strips on the frame so the text stays calm.
import { withArtDefaults } from "../../engine/core/makeCorePieces.js";
import { marginsFor } from "../../engine/core/layout.js";
import { fittedMetrics } from "../../engine/core/fontWidths.js";
import widths from "./widths.js";

const r = (n) => Math.round(n * 100) / 100;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const tokens = {
  palette: {
    paper: "#F4EBDD",
    ink: "#3B2416",
    names: "#3B2416",
    accent: "#8A5A2B",
    accent2: "#C9A25E",
    muted: "#7A5536",
    line: "#C9A25E",
  },
  fonts: {
    display: "Cinzel, Georgia, serif",
    serif: "Cormorant Garamond, Georgia, serif",
    sans: "Jost, system-ui, sans-serif",
    script: "Great Vibes, cursive",
  },
  card: "rect",
  stocks: [
    { id: "cream", label: "Cream card", color: "#F4EBDD" },
    { id: "sogan", label: "Sogan brown card", color: "#3B2416", ink: "#F4EBDD", names: "#F4EBDD", accent: "#C9A25E", accent2: "#A9773F", muted: "#DCC6A2", line: "#C9A25E" },
    { id: "white", label: "White card", color: "#FFFFFF" },
  ],
  // Cinzel carries the names and dates; Great Vibes has one weight, so it is never set bold.
  type: {
    kicker: { weight: 500, track: 0.26 },
    label: { weight: 500, track: 0.2 },
    names: { weight: 500, track: 0.08 },
    fullname: { weight: 600, track: 0.02 },
    amp: { weight: 400 },
    title: { weight: 400 },
    script: { weight: 400 },
    date: { weight: 600, track: 0.05 },
    bigdate: { weight: 500 },
    number: { weight: 400 },
    // Cinzel has no italic: the calendar's month stands upright
    calMonth: { italic: false },
  },
  // Widths measured in Chromium from the theme's own font files, every character by style and
  // weight (widths.js, written by scripts/font-widths.mjs).
  metrics: fittedMetrics(widths),
  // the kawung grid, faint, inside the frame on the backs and the banner; the gunungan on the front
  texture: { backs: 0.16, banner: 0.14 },
  emblem: 30,
};

const DISPLAY = tokens.fonts.display;

/* ---------- kawung ---------- */

// One kawung flower: four oval petals on the diagonals around (cx, cy), reaching about R out, each
// with a small seed, and a gold heart. fill: petal colour; seed: the seed colour (paper).
function kflower(cx, cy, R, { fill, seed, heart, seeds = true }) {
  const d = R * 0.54;
  const a = R * 0.46;
  const b = R * 0.38;
  let s = "";
  for (const ang of [45, 135, 225, 315]) {
    const t = (ang * Math.PI) / 180;
    const px = cx + d * Math.cos(t);
    const py = cy + d * Math.sin(t);
    s += `<ellipse cx="${r(px)}" cy="${r(py)}" rx="${r(a)}" ry="${r(b)}" transform="rotate(${ang} ${r(px)} ${r(py)})" fill="${fill}"/>`;
    if (seeds && R >= 1.6) {
      // the seed: a small oval along the petal, nearer its outer end
      const sx = cx + R * 0.62 * Math.cos(t);
      const sy = cy + R * 0.62 * Math.sin(t);
      s += `<ellipse cx="${r(sx)}" cy="${r(sy)}" rx="${r(a * 0.36)}" ry="${r(b * 0.2)}" transform="rotate(${ang} ${r(sx)} ${r(sy)})" fill="${seed}"/>`;
    }
  }
  if (heart) s += `<rect x="${r(cx - R * 0.1)}" y="${r(cy - R * 0.1)}" width="${r(R * 0.2)}" height="${r(R * 0.2)}" transform="rotate(45 ${r(cx)} ${r(cy)})" fill="${heart}"/>`;
  return s;
}

// A small diamond (the mlinjon of the parang rows), centred on (cx, cy), k mm across.
const diamond = (cx, cy, k, fill) =>
  `<path d="M${r(cx)} ${r(cy - k / 2)}L${r(cx + k / 2)} ${r(cy)}L${r(cx)} ${r(cy + k / 2)}L${r(cx - k / 2)} ${r(cy)}Z" fill="${fill}"/>`;

// The grid's tile, T mm square: petals on the diagonals meeting at every corner and at the centre,
// a seed in each petal, a four-point cross in each gap.
const TILE = 10;
function kawungTile(T, o) {
  const fill = o.accent;
  const seed = o.paper;
  const gold = o.dark ? o.accent : o.accent2;
  const a = T * 0.31;
  const b = T * 0.15;
  let s = "";
  for (const [px, py, ang] of [[T / 4, T / 4, 45], [3 * T / 4, T / 4, 135], [T / 4, 3 * T / 4, 135], [3 * T / 4, 3 * T / 4, 45]]) {
    s += `<ellipse cx="${r(px)}" cy="${r(py)}" rx="${r(a)}" ry="${r(b)}" transform="rotate(${ang} ${r(px)} ${r(py)})" fill="${fill}"/>`;
    s += `<ellipse cx="${r(px)}" cy="${r(py)}" rx="${r(a * 0.42)}" ry="${r(b * 0.3)}" transform="rotate(${ang} ${r(px)} ${r(py)})" fill="${seed}"/>`;
  }
  // the four-point crosses in the gaps (edge midpoints), and the hearts where petals meet
  const k = T * 0.07;
  const cross = (x, y) => `<path d="M${r(x)} ${r(y - k * 1.6)}L${r(x + k * 0.4)} ${r(y - k * 0.4)}L${r(x + k * 1.6)} ${r(y)}L${r(x + k * 0.4)} ${r(y + k * 0.4)}L${r(x)} ${r(y + k * 1.6)}L${r(x - k * 0.4)} ${r(y + k * 0.4)}L${r(x - k * 1.6)} ${r(y)}L${r(x - k * 0.4)} ${r(y - k * 0.4)}Z" fill="${gold}"/>`;
  for (const [x, y] of [[T / 2, 0], [0, T / 2], [T / 2, T], [T, T / 2]]) s += cross(x, y);
  for (const [x, y] of [[0, 0], [T, 0], [0, T], [T, T], [T / 2, T / 2]]) s += diamond(x, y, T * 0.06, gold);
  return s;
}

/* ---------- parang ---------- */

// A strip of parang between y and y + h, from x for len mm: broad S-shaped blades leaning the same
// way, each split along its spine by a fine paper line (the batik's white contour), with a gold
// diamond (mlinjon) in the middle of each gap, edged by two fine rules.
// The blades are kept few and wide so the strip still reads as parang, not hatching, in print.
function parangStrip(x, y, len, h, o) {
  const u = h * 0.82;
  const yb = y + h * 0.1;
  const hh = h * 0.8;
  const lean = hh * 0.75;
  const n = Math.max(3, Math.floor((len - lean - h * 0.2) / u) + 1);
  const x0 = x + (len - (n - 1) * u - lean) / 2;
  const gold = o.dark ? o.accent : o.accent2;
  // spine from A (low left) to B (high right); v along it, (nx, ny) across it
  const L = Math.hypot(lean, hh);
  const vx = lean / L;
  const vy = -hh / L;
  const nx = -vy;
  const ny = vx;
  const t = L * 0.44;
  let d = "";
  let slit = "";
  for (let i = 0; i < n; i++) {
    const ax = x0 + i * u;
    const ay = yb + hh;
    const bx = ax + lean;
    const by = yb;
    const P = (k, off) => `${r(ax + vx * L * k + nx * off)} ${r(ay + vy * L * k + ny * off)}`;
    // one edge swells near A, the other near B: an S
    d += `M${r(ax)} ${r(ay)}C${P(0.3, t)} ${P(0.7, t * 0.35)} ${r(bx)} ${r(by)}C${P(0.7, -t)} ${P(0.3, -t * 0.35)} ${r(ax)} ${r(ay)}Z`;
    slit += `M${P(0.2, t * 0.06)}C${P(0.4, t * 0.12)} ${P(0.6, -t * 0.12)} ${P(0.8, -t * 0.06)}`;
  }
  let s = `<path d="${d}" fill="${o.accent}"/>`;
  s += `<path d="${slit}" fill="none" stroke="${o.paper}" stroke-width="${r(clamp(h * 0.05, 0.12, 0.2))}" stroke-linecap="round"/>`;
  // a mlinjon diamond in the middle of every gap
  for (let i = 0; i < n - 1; i++) s += diamond(x0 + (i + 0.5) * u + lean / 2, yb + hh / 2, h * 0.16, gold);
  const rule = `stroke="${o.line}" stroke-width=".18" fill="none"`;
  s += `<path d="M${r(x)} ${r(y)}H${r(x + len)}M${r(x)} ${r(y + h)}H${r(x + len)}" ${rule}/>`;
  return s;
}

/* ---------- gunungan ---------- */

// The gunungan's outline in a 1 x 1 box centred on 0, its left half from the base to the tip: a
// wide flat base, a stepped foot (the stage's plinth), full rounded shoulders, then a long concave
// taper to a fine tip. The right half mirrors it. "L" is a line, "C" a cubic to its last point.
const G = [
  ["M", [-0.5, 0.5]], ["L", [-0.5, 0.39]], ["L", [-0.455, 0.39]], ["L", [-0.455, 0.29]],
  ["C", [-0.455, 0.06], [-0.4, -0.12], [-0.22, -0.27]],
  ["C", [-0.11, -0.36], [-0.035, -0.42], [0, -0.5]],
];
function gPath(cx, cy, W, H, k = 1, ay = 0) {
  const P = (p, flip) => `${r(cx + (flip ? -p[0] : p[0]) * W * k)} ${r(cy + (ay + (p[1] - ay) * k) * H)}`;
  let d = "";
  for (const [cmd, ...pts] of G) d += cmd + pts.map((p) => P(p)).join(" ");
  // back down the right side: each segment reversed, ending where the one before it ended
  for (let i = G.length - 1; i > 0; i--) {
    const [cmd, ...pts] = G[i];
    const prev = G[i - 1][G[i - 1].length - 1];
    d += cmd === "C" ? `C${P(pts[1], true)} ${P(pts[0], true)} ${P(prev, true)}` : `L${P(prev, true)}`;
  }
  return d + "Z";
}

// An almond leaf from (x, y), len long, pointing at angle deg (0 = right, -90 = up).
function leaf(x, y, len, deg) {
  const t = (deg * Math.PI) / 180;
  const ex = x + len * Math.cos(t);
  const ey = y + len * Math.sin(t);
  const w = len * 0.32;
  const px = -Math.sin(t) * w;
  const py = Math.cos(t) * w;
  const mx = (x + ex) / 2;
  const my = (y + ey) / 2;
  return `M${r(x)} ${r(y)}Q${r(mx + px)} ${r(my + py)} ${r(ex)} ${r(ey)}Q${r(mx - px)} ${r(my - py)} ${r(x)} ${r(y)}Z`;
}

// The gunungan, H mm tall, centred on (cx, cy): a double outline, the gate at its foot, and the
// tree of life: a stem with pairs of leaves rising to the tip and a kawung flower at its heart.
function gunungan(cx, cy, H, o) {
  const W = H * 0.74;
  const ink = o.accent;
  const gold = o.dark ? o.accent : o.accent2;
  const sw = r(clamp(H * 0.011, 0.16, 0.42));
  const X = (u) => r(cx + u * W);
  const Y = (v) => r(cy + v * H);
  let s = `<path d="${gPath(cx, cy, W, H)}" fill="${o.paper}" stroke="${ink}" stroke-width="${sw}"/>`;
  s += `<path d="${gPath(cx, cy, W, H, 0.87, 0.14)}" fill="${gold}" fill-opacity="${o.dark ? 0.14 : 0.18}" stroke="${gold}" stroke-width="${r(sw * 0.8)}"/>`;
  // the gate: an outlined stepped roof over a door with a round head
  const gate = `M${X(-0.12)} ${Y(0.455)}V${Y(0.33)}H${X(-0.15)}V${Y(0.3)}H${X(-0.105)}V${Y(0.27)}H${X(-0.065)}V${Y(0.24)}H${X(0.065)}V${Y(0.27)}` +
    `H${X(0.105)}V${Y(0.3)}H${X(0.15)}V${Y(0.33)}H${X(0.12)}V${Y(0.455)}`;
  s += `<path d="${gate}" fill="${o.paper}" stroke="${ink}" stroke-width="${sw}" stroke-linejoin="miter"/>`;
  s += `<path d="M${X(-0.045)} ${Y(0.455)}V${Y(0.385)}A${r(0.045 * W)} ${r(0.045 * W)} 0 0 1 ${X(0.045)} ${Y(0.385)}V${Y(0.455)}Z" fill="${ink}"/>`;
  s += `<path d="M${X(-0.3)} ${Y(0.455)}H${X(0.3)}" stroke="${ink}" stroke-width="${sw}"/>`;
  // the tree: the stem, then leaves in pairs, smaller toward the tip
  s += `<path d="M${X(0)} ${Y(0.235)}V${Y(-0.37)}" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round"/>`;
  let leaves = "";
  for (const [v, len, deg] of [[0.17, 0.2, -18], [-0.1, 0.19, -32], [-0.22, 0.15, -42], [-0.32, 0.1, -52]]) {
    const L = len * H;
    leaves += leaf(cx, cy + v * H, L, deg) + leaf(cx, cy + v * H, L, 180 - deg);
  }
  s += `<path d="${leaves}" fill="${ink}"/>`;
  // gold seeds between the leaf pairs
  for (const [u, v] of [[0.2, 0.02], [0.15, -0.17]]) {
    s += `<circle cx="${X(u)}" cy="${Y(v)}" r="${r(H * 0.011)}" fill="${gold}"/><circle cx="${X(-u)}" cy="${Y(v)}" r="${r(H * 0.011)}" fill="${gold}"/>`;
  }
  s += `<circle cx="${X(0)}" cy="${Y(0.035)}" r="${r(H * 0.088)}" fill="${o.paper}" stroke="${gold}" stroke-width="${r(sw * 0.6)}"/>`;
  s += kflower(cx, cy + 0.035 * H, H * 0.075, { fill: ink, seed: o.paper, heart: gold, seeds: H >= 20 });
  s += diamond(cx, cy - 0.415 * H, H * 0.03, gold);
  return s;
}

/* ---------- the art ---------- */

const art = {
  // The kawung grid as a pattern (one per stock, so a sheet's colours follow its stock).
  defs(o) {
    return `<pattern id="kawung-grid-${o.stock || "x"}" width="${TILE}" height="${TILE}" patternUnits="userSpaceOnUse">${kawungTile(TILE, o)}</pattern>`;
  },

  // A corner bracket inside the frame: a kawung flower at its knee and two tapering arms, each with
  // a gold diamond partway and a gold bud at its end.
  corner(w, h, size, which, o) {
    const { m } = marginsFor(w, h);
    const s = Math.min(size, clamp(Math.min(w, h) * 0.2, 9, 30));
    const right = which === "tr" || which === "br";
    const bottom = which === "bl" || which === "br";
    const X = (u) => r(right ? w - u : u);
    const Y = (v) => r(bottom ? h - v : v);
    const g = gapOf(m);
    const i0 = m + g + clamp(s * 0.06, 0.8, 1.8);
    const R = clamp(s * 0.14, 1.5, 4);
    const c = i0 + R * 0.9;
    const gold = o.dark ? o.accent : o.accent2;
    const len = s - 0.8;
    let out = kflower(+X(c), +Y(c), R, { fill: o.accent, seed: o.paper, heart: gold });
    const from = c + R * 1.2;
    if (len > from + 3) {
      // each arm tapers from the flower to a gold bud, like a brush stroke
      const bud = clamp(s * 0.07, 1.2, 2.2);
      const t = r(clamp(s * 0.012, 0.2, 0.36));
      const end = len - bud;
      out += `<path d="M${X(from)} ${Y(c - t)}L${X(end)} ${Y(c)}L${X(from)} ${Y(c + t)}Z` +
        `M${X(c - t)} ${Y(from)}L${X(c)} ${Y(end)}L${X(c + t)} ${Y(from)}Z" fill="${o.accent}"/>`;
      const sx = right ? -1 : 1;
      const sy = bottom ? -1 : 1;
      out += `<path d="${leaf(+X(end), +Y(c), bud, sx > 0 ? 0 : 180)}${leaf(+X(c), +Y(end), bud, sy > 0 ? 90 : -90)}" fill="${gold}"/>`;
      const mid = from + (end - from) * 0.4;
      const k = clamp(s * 0.04, 0.7, 1.2);
      out += diamond(+X(mid), +Y(c), k, gold) + diamond(+X(c), +Y(mid), k, gold);
    }
    return out;
  },

  // A gold hairline and a fine brown line inside it, with a parang strip set into the top and
  // bottom edges, centred.
  frame(w, h, margin, o) {
    const g = gapOf(margin);
    const outer = o.shape(margin, margin, w - 2 * margin, h - 2 * margin);
    const inner = o.shape(margin + g, margin + g, w - 2 * (margin + g), h - 2 * (margin + g));
    let s = `<path d="${outer}" fill="none" stroke="${o.line}" stroke-width="${r(clamp(margin * 0.045, 0.22, 0.38))}"/>` +
      `<path d="${inner}" fill="none" stroke="${o.accent}" stroke-width=".18"/>`;
    const bh = clamp(margin * 0.48, 1.6, 3.8);
    const len = r(Math.min(w * 0.36, 70));
    if (w >= 40) {
      for (const yc of [margin + g / 2, h - margin - g / 2]) {
        const y = yc - bh / 2;
        const x = (w - len) / 2;
        s += `<rect x="${r(x - bh * 0.3)}" y="${r(y)}" width="${r(len + bh * 0.6)}" height="${r(bh)}" fill="${o.paper}"/>`;
        s += parangStrip(x, y, len, bh, o);
        s += diamond(x - bh * 0.55, yc, bh * 0.55, o.accent) + diamond(x + len + bh * 0.55, yc, bh * 0.55, o.accent);
      }
    }
    return s;
  },

  // A small kawung flower between two gold rules that end in diamonds.
  divider(cx, cy, half, o) {
    const R = 1.45;
    const gold = o.dark ? o.accent : o.accent2;
    const a = R + 1.3;
    const b = Math.max(a + 2, half - 1);
    let s = `<path d="M${r(cx - b)} ${r(cy)}H${r(cx - a)}M${r(cx + a)} ${r(cy)}H${r(cx + b)}" stroke="${o.line}" stroke-width=".25" fill="none"/>`;
    s += diamond(cx - b - 0.6, cy, 1.1, gold) + diamond(cx + b + 0.6, cy, 1.1, gold);
    if (half >= 16) s += `<circle cx="${r(cx - a - 1.2)}" cy="${r(cy)}" r=".38" fill="${o.accent}"/><circle cx="${r(cx + a + 1.2)}" cy="${r(cy)}" r=".38" fill="${o.accent}"/>`;
    return s + kflower(cx, cy, R, { fill: o.accent, seed: o.paper, heart: gold, seeds: false });
  },

  // The gunungan in a size-square box; a kawung flower when the box is small.
  motif(cx, cy, size, o) {
    if (size < 9) return kflower(cx, cy, size * 0.48, { fill: o.accent, seed: o.paper, heart: o.dark ? o.accent : o.accent2, seeds: size >= 5 });
    return gunungan(cx, cy, size, o);
  },

  // The initials inside a gunungan outline: a kawung flower above them, the gate below.
  monogram(cx, cy, size, initials, o) {
    const H = size;
    const W = H * 0.76;
    const gold = o.dark ? o.accent : o.accent2;
    const sw = r(clamp(H * 0.012, 0.2, 0.4));
    const X = (u) => r(cx + u * W);
    const Y = (v) => r(cy + v * H);
    let s = `<path d="${gPath(cx, cy, W, H)}" fill="${o.paper}" stroke="${o.accent}" stroke-width="${sw}"/>`;
    s += `<path d="${gPath(cx, cy, W, H, 0.88, 0.12)}" fill="none" stroke="${gold}" stroke-width="${r(sw * 0.75)}"/>`;
    s += kflower(cx, cy - 0.2 * H, H * 0.07, { fill: o.accent, seed: o.paper, heart: gold, seeds: H >= 24 });
    s += diamond(cx, cy - 0.37 * H, H * 0.035, gold);
    const fs = r(H * 0.22);
    const base = r(cy + H * 0.15);
    const t = (x, c) => `<text x="${r(x)}" y="${base}" text-anchor="middle" font-family="${DISPLAY}" font-size="${fs}" font-weight="500" fill="${o.names}">${c}</text>`;
    s += t(cx - W * 0.17, initials[0]) + t(cx + W * 0.17, initials[1]);
    s += diamond(cx, cy + H * 0.075, H * 0.045, gold);
    // the gate's stepped roof under the initials
    s += `<path d="M${X(-0.16)} ${Y(0.42)}H${X(-0.1)}V${Y(0.38)}H${X(-0.05)}V${Y(0.34)}H${X(0.05)}V${Y(0.38)}H${X(0.1)}V${Y(0.42)}H${X(0.16)}" fill="none" stroke="${o.accent}" stroke-width="${r(sw * 0.8)}"/>`;
    return s;
  },

  // The kawung grid filling the rect, drawn smaller on small areas.
  pattern(x, y, w, h, opacity, o) {
    const k = clamp(Math.min(w, h) / 90, 0.45, 1.4);
    const fill = `url(#kawung-grid-${o.stock || "x"})`;
    return `<g opacity="${r(Math.min(1, opacity) * 0.55)}" transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="${fill}"/></g>`;
  },

  // A double line around the photo with a small kawung flower at each corner.
  photoFrame(x, y, w, h, o) {
    const g = 1.8;
    const gold = o.dark ? o.accent : o.accent2;
    let s = `<path d="${o.shape(x - g, y - g, w + 2 * g, h + 2 * g)}" fill="none" stroke="${o.line}" stroke-width=".3"/>` +
      `<path d="${o.shape(x - 0.5, y - 0.5, w + 1, h + 1)}" fill="none" stroke="${o.accent}" stroke-width=".18"/>`;
    for (const [cx, cy] of [[x - g, y - g], [x + w + g, y - g], [x - g, y + h + g], [x + w + g, y + h + g]]) {
      s += `<circle cx="${r(cx)}" cy="${r(cy)}" r="1.5" fill="${o.paper}"/>` + kflower(cx, cy, 1.3, { fill: o.accent, seed: o.paper, heart: gold, seeds: false });
    }
    return s;
  },
};

// The gap between the frame's two lines.
function gapOf(m) {
  return r(clamp(m * 0.2, 0.8, 1.6));
}

export default withArtDefaults(art);
