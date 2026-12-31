// Pure ES module: usable from Node and the browser.
// Dusty Rose Peony: tokens and art for the core pieces. Layered blush peonies whose petals are
// translucent, so where they overlap the rose deepens, with taupe leaves and a rose-gold hairline
// frame on a scalloped card. All drawn here as original paths:
//   bloom   a three-quarter peony: four rings of ruffled petals cupped around a small heart of
//           curled petals and rose-gold stamens;
//   bud     a round bud held by two sepals;
//   leaf    a long pointed leaflet, in threes as a peony leaf.
// The clusters live in the corners; the centre stays clean, with a fine divider and a small bloom.
import { withArtDefaults } from "../../engine/core/makeCorePieces.js";
import { marginsFor } from "../../engine/core/layout.js";
import { mix } from "../../engine/core/tokens.js";

const r = (n) => Math.round(n * 100) / 100;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DEG = Math.PI / 180;

export const tokens = {
  palette: {
    paper: "#FBF3F1",
    ink: "#4A2E33",
    names: "#4A2E33",
    accent: "#C98B92",
    accent2: "#B48A6E",
    // kickers and script titles: a deeper dusty rose (4.6:1 on blush), as the accent is pale
    muted: "#94606A",
    // the rose-gold hairlines
    line: "#B48A6E",
    // the small capital labels (event labels, menu courses, programme times): 5.1:1 on blush
    label: "#8E5A62",
  },
  fonts: {
    display: "Peony Display, Georgia, serif",
    serif: "Cormorant Garamond, Georgia, serif",
    sans: "Peony Sans, system-ui, sans-serif",
    script: "Peony Script, cursive",
  },
  card: "scallop",
  stocks: [
    { id: "blush", label: "Blush card", color: "#FBF3F1", labelColor: "#8E5A62" },
    { id: "white", label: "White card", color: "#FFFFFF", labelColor: "#8E5A62" },
    { id: "mulberry", label: "Mulberry card", color: "#4A2E33", labelColor: "#E8C4C7", ink: "#FBF3F1", names: "#FBF3F1", accent: "#E3B5BA", accent2: "#C9A089", muted: "#E8C4C7", line: "#C9A089" },
  ],
  // Playfair capitals for the names, Cormorant for the text, Lato kickers widely tracked.
  // Parisienne has one weight, so it is never set bold.
  type: {
    kicker: { weight: 700, track: 0.28 },
    label: { weight: 700, track: 0.2 },
    names: { weight: 400, track: 0.08 },
    fullname: { weight: 400, track: 0.01 },
    amp: { weight: 400 },
    // Parisienne's descenders run deep: the "g" of a two-line "Selamat Datang" needs room below the
    // title (tail), while its two lines stay close (lh)
    title: { weight: 400, color: "muted", lh: 1.15, tail: 0.15 },
    script: { weight: 400 },
    body: { weight: 500 },
    detail: { weight: 600 },
    small: { weight: 500 },
    date: { weight: 400, track: 0.06 },
    bigdate: { weight: 400 },
    number: { weight: 400 },
  },
  // Measured with fontTools on the long-name fixture and M-heavy names, worst case plus a margin.
  // Parisienne averages under 0.5 em on titles, but its swashed capitals run wide on short words
  // ("Menu" measures 0.65 em in the browser), so its estimate errs on that side.
  metrics: { display: { em: 0.56, caps: 0.75 }, serif: { em: 0.5, caps: 0.76 }, sans: { em: 0.56, caps: 0.8 }, script: { em: 0.65, caps: 1.1 } },
  emblem: 24,
  // The large peony clusters in the 52 mm corners left the welcome 43 mm: "Selamat Datang" and
  // "Welcome" printed at half size. 36 mm corners give the title its full width.
  bannerCorners: { tl: 36, br: 36 },
};

const DISPLAY = tokens.fonts.display;
const SCRIPT = tokens.fonts.script;

/* ---------- colour ---------- */

// The colours the flowers draw in on a stock: blush, rose and deep rose petals, taupe leaves, a
// rose-gold heart, and a fine petal edge.
function inks(o) {
  if (o.dark) {
    return {
      blush: mix(o.accent, "#FFFFFF", 0.35),
      rose: o.accent,
      deep: mix(o.accent, "#FFFFFF", 0.1),
      edge: mix(o.accent, "#FFFFFF", 0.45),
      leaf: o.accent2,
      vein: mix(o.accent2, "#FFFFFF", 0.3),
      gold: o.line,
      // on a dark card the petals sit on a faint rose silhouette, so they glow rather than go grey
      under: mix(o.paper, o.accent, 0.22),
      k: 1.3,
    };
  }
  return {
    blush: mix(o.accent, o.paper, 0.45),
    rose: o.accent,
    deep: mix(o.accent, o.ink, 0.28),
    edge: mix(o.accent, o.ink, 0.5),
    leaf: o.accent2,
    vein: mix(o.accent2, o.ink, 0.3),
    gold: o.line,
    under: o.paper,
    k: 1,
  };
}

/* ---------- drawing helpers ---------- */

// A small seeded random, so every bloom is a little different but prints the same every time.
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

/* ---------- the peony ---------- */

/**
 * A peony in three-quarter view, centred on (cx, cy), about R in radius: wide outer petals splayed
 * behind and drooping below, a cup of rose petals crowded with small crumpled ones, a ruffled heart with rose-gold stamens,
 * and the cup's front wall of layered petals with crinkled lips (crinkled rims and the crowded cup are what tell a
 * peony from a camellia). Every petal is translucent, so
 * overlaps deepen. tilt: the bloom's turn in degrees; seed: its variation. An opaque silhouette
 * goes first, so lines behind the bloom do not show through it.
 */
function bloom(cx, cy, R, o, { tilt = 0, seed = 1, under = true, open = 1 } = {}) {
  const c = inks(o);
  const rand = rng(seed);
  const cos = Math.cos(tilt * DEG);
  const sin = Math.sin(tilt * DEG);
  // the bloom's own unit coordinates (x right, y down) -> card mm
  const T = ([x, y]) => [cx + (x * cos - y * sin) * R, cy + (x * sin + y * cos) * R];
  const sw = r(clamp(R * 0.012, 0.05, 0.14));
  const petal = (pts, fill, op, edge = 0.34) =>
    `<path d="${smooth(pts.map(T))}" fill="${fill}" fill-opacity="${r(Math.min(0.95, op * c.k))}" stroke="${c.edge}" stroke-opacity="${edge}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  // under 3 mm a crinkle per lobe prints as noise: small blooms and buds get half the lobes
  const lob = (n) => (R < 3 ? Math.max(1, Math.ceil(n / 2)) : n);
  // a fan petal about (ox, oy): from radius r0 at angle a out to a ruffled rim at r1; sq squashes y
  const fan = (ox, oy, a, half, r0, r1, sq, many) => {
    const lobes = lob(many);
    const at = (rad, ang) => [ox + rad * Math.cos(ang), oy + rad * Math.sin(ang) * sq];
    const pts = [at(r0, a), at(r1 * 0.55, a - half * 0.8), at(r1 * 0.88, a - half)];
    // a crinkled rim: rounded lobes with small notches between them (a camellia's rim is smooth)
    const steps = 6 * lobes;
    for (let j = 0; j <= steps; j++) {
      const u = j / steps;
      const ruffle = 0.87 + 0.13 * Math.pow(Math.abs(Math.sin(u * Math.PI * lobes)), 0.6) + (u > 0.2 && u < 0.8 ? 0.04 : 0);
      pts.push(at(r1 * ruffle, a - half * 0.9 + half * 1.8 * u));
    }
    pts.push(at(r1 * 0.88, a + half), at(r1 * 0.55, a + half * 0.8));
    return pts;
  };
  // a front-wall petal: a broad shield from the bloom's lower edge up to a ruffled lip
  const shield = (xc, wid, top, bottom, many) => {
    const lobes = lob(many);
    const x0 = xc - wid / 2;
    const x1 = xc + wid / 2;
    const pts = [];
    const steps = 6 * lobes;
    for (let j = 0; j <= steps; j++) {
      const u = j / steps;
      pts.push([x0 + (x1 - x0) * u, top - 0.09 * Math.pow(Math.abs(Math.sin(u * Math.PI * lobes)), 0.6) - 0.03 * Math.sin(u * Math.PI)]);
    }
    pts.push([x1 + 0.03, top + (bottom - top) * 0.4], [xc + wid * 0.4, bottom - 0.1], [xc + wid * 0.12, bottom], [xc - wid * 0.12, bottom], [xc - wid * 0.4, bottom - 0.1], [x0 - 0.03, top + (bottom - top) * 0.4]);
    return pts;
  };
  const j = () => (rand() - 0.5) * 0.22;
  let back = "";
  let s = "";
  // 1. outer petals splayed behind (upper half) and drooping below, wide and blush
  const outer = [];
  // a half-open bloom (open < 1) keeps its outer petals closer, so it reads as a deeper cup
  const backs = open < 1 ? [-150, -112, -68, -30, 170, 10] : [-160, -122, -90, -58, -20, 14, 166];
  const fronts = open < 1 ? [70, 110] : [52, 90, 128];
  for (const a of backs) outer.push(fan(0, -0.05, (a * DEG) + j(), 0.5 + rand() * 0.12, 0.2, (0.96 + rand() * 0.08) * (open < 1 ? 0.82 : 1), 0.74, 2 + Math.round(rand())));
  for (const a of fronts) outer.push(fan(0, 0, (a * DEG) + j(), 0.5 + rand() * 0.1, 0.25, (0.9 + rand() * 0.06) * (open < 1 ? 0.84 : 1), 0.74, 2));
  for (const pts of outer) {
    if (under) back += `<path d="${smooth(pts.map(T))}" fill="${c.under}"/>`;
    s += petal(pts, c.blush, 0.55);
  }
  // 2. the inside of the cup: rose petals standing behind the heart
  for (const a of [-150, -112, -70, -30]) s += petal(fan(0, -0.16, (a * DEG) + j(), 0.42, 0.08, 0.6 + rand() * 0.06, 0.78, 2), c.rose, 0.4);
  // 2b. the crown: a ring of small crumpled petals filling the cup, the peony's many-petalled heart
  if (R >= 3) {
    for (const a of [-165, -125, -88, -52, -15, 20, 160]) {
      s += petal(fan(0, -0.1, (a * DEG) + j(), 0.36, 0.06, 0.4 + rand() * 0.07, 0.72, 3), rand() < 0.5 ? c.rose : c.blush, 0.36, 0.4);
    }
  }
  // 3. the heart: small curled petals and rose-gold stamens
  for (const a of [-140, -95, -50, -10, 200]) s += petal(fan(0, -0.12, (a * DEG) + j(), 0.55, 0.02, 0.3 + rand() * 0.05, 0.8, 1), c.deep, 0.42, 0.45);
  if (R >= 2.5) {
    const n = R >= 6 ? 8 : 5;
    for (let i = 0; i < n; i++) {
      const [x, y] = T([(rand() - 0.5) * 0.34, -0.14 + (rand() - 0.5) * 0.1]);
      s += `<circle cx="${r(x)}" cy="${r(y)}" r="${r(clamp(R * 0.026, 0.1, 0.3))}" fill="${c.gold}" fill-opacity=".9"/>`;
    }
  }
  // 4. the front wall of the cup: layered petals, the middle one in front
  const lip = open < 1 ? -0.1 : 0;
  // (four narrower petals behind three in front, so the wall reads as layered, not as one shell)
  for (const x of [-0.5, -0.17, 0.17, 0.5]) s += petal(shield(x, 0.46, lip - 0.04 + j() * 0.3, 0.5, 2), c.rose, 0.34);
  s += petal(shield(-0.34, 0.62, lip + 0.04 + j() * 0.3, 0.6, 3), c.rose, 0.4);
  s += petal(shield(0.34, 0.62, lip + 0.04 + j() * 0.3, 0.6, 3), c.rose, 0.4);
  s += petal(shield(0.02, 0.62, lip + 0.13, 0.66, 3), c.blush, 0.58);
  if (R >= 5) {
    // faint creases on the front petals, down toward their base
    for (const [x0, x1] of [[-0.36, -0.3], [0.04, 0.02], [0.36, 0.3]]) {
      const [ax, ay] = T([x0, 0.14]);
      const [bx, by] = T([x1, 0.5]);
      s += `<path d="M${r(ax)} ${r(ay)}L${r(bx)} ${r(by)}" stroke="${c.edge}" stroke-opacity=".2" stroke-width="${r(sw * 0.8)}" stroke-linecap="round"/>`;
    }
  }
  return back + s;
}

// A peony leaflet's outline, base at 0 0, pointing right, len long.
// bend: how far the tip curls to one side, as a share of the length.
function leafPath(len, wide = 0.17, bend = 0.06) {
  const L = len;
  const W = L * wide;
  const B = L * bend;
  return `M0 0C${r(L * 0.2)} ${r(-W * 1.15)} ${r(L * 0.6)} ${r(-W * 1.05 + B * 0.6)} ${r(L)} ${r(B)}C${r(L * 0.64)} ${r(W * 0.8 + B * 0.6)} ${r(L * 0.24)} ${r(W * 1.05)} 0 0Z`;
}
// A leaflet with its base at (x, y), pointing at deg, with a fine central vein.
function leaf(x, y, len, deg, o, { op = 0.42, under = true, wide = 0.17, bend = 0.06 } = {}) {
  const c = inks(o);
  const d = leafPath(len, wide, bend);
  const sw = r(clamp(len * 0.012, 0.05, 0.14));
  return `<g transform="translate(${r(x)} ${r(y)}) rotate(${r(deg)})">` +
    (under ? `<path d="${d}" fill="${c.under}"/>` : "") +
    `<path d="${d}" fill="${c.leaf}" fill-opacity="${r(Math.min(0.95, op * c.k))}" stroke="${c.vein}" stroke-opacity=".45" stroke-width="${sw}"/>` +
    (len >= 3 ? `<path d="M${r(len * 0.06)} 0Q${r(len * 0.5)} ${r(len * bend * 0.1)} ${r(len * 0.86)} ${r(len * bend * 0.8)}" fill="none" stroke="${c.vein}" stroke-opacity=".5" stroke-width="${sw}" stroke-linecap="round"/>` : "") +
    "</g>";
}
// A spray of peony leaves: a gently curved stem with a broad leaf to each side and one at the tip.
// curl: which way the stem bows (1 or -1).
function leaf3(x, y, len, deg, o, { curl = 1, ...opts } = {}) {
  const c = inks(o);
  const t = deg * DEG;
  const n = [-Math.sin(t) * curl, Math.cos(t) * curl];
  const at = (u) => {
    const bow = Math.sin(u * Math.PI) * len * 0.08;
    return [x + Math.cos(t) * len * u + n[0] * bow, y + Math.sin(t) * len * u + n[1] * bow];
  };
  const dir = (u) => {
    const a = at(Math.max(0, u - 0.02));
    const b = at(Math.min(1, u + 0.02));
    return Math.atan2(b[1] - a[1], b[0] - a[0]) / DEG;
  };
  const sw = r(clamp(len * 0.014, 0.06, 0.16));
  const tip = 0.52;
  const m = at(tip / 2);
  const e = at(tip);
  let s = `<path d="M${r(x)} ${r(y)}Q${r(m[0] * 2 - (x + e[0]) / 2)} ${r(m[1] * 2 - (y + e[1]) / 2)} ${r(e[0])} ${r(e[1])}" fill="none" stroke="${c.vein}" stroke-opacity=".6" stroke-width="${sw}" stroke-linecap="round"/>`;
  const leafOpts = { wide: 0.24, ...opts };
  const p1 = at(0.22);
  const p2 = at(0.4);
  s += leaf(p1[0], p1[1], len * 0.44, dir(0.22) + 42 * curl, o, { ...leafOpts, bend: 0.07 * curl });
  s += leaf(p2[0], p2[1], len * 0.46, dir(0.4) - 40 * curl, o, { ...leafOpts, bend: -0.07 * curl });
  s += leaf(e[0], e[1], len * 0.5, dir(tip), o, { ...leafOpts, bend: 0.03 * curl });
  return s;
}
// A bud at (x, y), about rad in radius, pointing at deg: an egg of rose petals with a blush petal
// wrapping one side, held by two sepals, on a stem coming from behind.
function bud(x, y, rad, deg, o, { stem = 1.6, under = true } = {}) {
  const c = inks(o);
  const t = deg * DEG;
  const cs = Math.cos(t);
  const sn = Math.sin(t);
  const T = (u, v) => [x + (u * cs - v * sn) * rad, y + (u * sn + v * cs) * rad];
  const P = (u, v) => T(u, v).map(r).join(" ");
  const sw = r(clamp(rad * 0.04, 0.06, 0.16));
  const egg = `M${P(-0.75, 0)}C${P(-0.8, -1)} ${P(0.55, -1.02)} ${P(1.15, 0)}C${P(0.55, 1.02)} ${P(-0.8, 1)} ${P(-0.75, 0)}Z`;
  const wrap = `M${P(-0.7, 0.2)}C${P(-0.6, -0.9)} ${P(0.5, -0.95)} ${P(1.1, -0.05)}C${P(0.4, -0.35)} ${P(-0.2, -0.3)} ${P(-0.7, 0.2)}Z`;
  const [bx, by] = T(-0.7, 0);
  const [ex, ey] = T(-0.7 - stem, 0.25 * stem);
  const [qx, qy] = T(-0.7 - stem * 0.5, 0.25 * stem * 0.1);
  return `<path d="M${r(ex)} ${r(ey)}Q${r(qx)} ${r(qy)} ${r(bx)} ${r(by)}" fill="none" stroke="${c.vein}" stroke-opacity=".7" stroke-width="${sw}" stroke-linecap="round"/>` +
    (under ? `<path d="${egg}" fill="${c.under}"/>` : "") +
    `<path d="${egg}" fill="${c.rose}" fill-opacity="${r(Math.min(0.95, 0.5 * c.k))}" stroke="${c.edge}" stroke-opacity=".38" stroke-width="${sw}"/>` +
    `<path d="${wrap}" fill="${c.blush}" fill-opacity="${r(Math.min(0.95, 0.6 * c.k))}"/>` +
    leaf(bx, by, rad * 1.45, deg - 24, o, { under: false, op: 0.6, wide: 0.17 }) +
    leaf(bx, by, rad * 1.3, deg + 28, o, { under: false, op: 0.6, wide: 0.17 });
}

/* ---------- the corner clusters ---------- */

/**
 * A cluster in the s x s square at a corner. Positions are given as (u, v): mm away from the
 * corner along the card's edge and down (or up) its side; angles are mirrored to match, but each
 * bloom keeps its face up. variant 0 or 1 gives the cluster a slightly different arrangement.
 */
function cluster(w, h, s, which, o) {
  const right = which === "tr" || which === "br";
  const bottom = which === "bl" || which === "br";
  const sx = right ? -1 : 1;
  const sy = bottom ? -1 : 1;
  const P = (u, v) => [right ? w - u : u, bottom ? h - v : v];
  // an angle in the corner's own frame (0 = along the edge, 90 = along the side) on the card
  const A = (deg) => Math.atan2(Math.sin(deg * DEG) * sy, Math.cos(deg * DEG) * sx) / DEG;
  const seed = { tl: 3, tr: 7, bl: 11, br: 17 }[which] + Math.round(s);
  const tilt = (deg) => deg * sx * sy;
  const { m } = marginsFor(w, h);
  // keep everything at least `edge` mm from the trim
  const edge = Math.max(2.4, m * 0.4);
  let out = "";

  if (s >= 36) {
    // three blooms: a large one over the frame's corner, a smaller one along the edge and a third
    // down the side, with buds beyond them and leaves reaching out along both edges and inward
    const R = s * 0.25;
    const cu = Math.max(R + edge * 0.6, s * 0.34);
    const cv = Math.max(R * 0.8 + edge, s * 0.3);
    const R2 = s * 0.15;
    const R3 = s * 0.115;
    out += leaf3(...P(cu + R * 0.3, cv - R * 0.25), s * 0.44, A(-6), o, { curl: sx * sy });
    out += leaf3(...P(cu - R * 0.3, cv + R * 0.3), s * 0.46, A(96), o, { curl: -sx * sy });
    out += leaf3(...P(cu + R * 0.35, cv + R * 0.35), s * 0.3, A(46), o, { curl: sx * sy });
    out += bud(...P(s * 0.9, Math.max(edge + s * 0.05, s * 0.11)), s * 0.05, A(-8), o, { stem: 4 });
    out += bud(...P(Math.max(edge + s * 0.05, s * 0.1), s * 0.88), s * 0.05, A(98), o, { stem: 4 });
    out += leaf(...P(cu + R * 0.6, cv + R * 0.1), s * 0.26, A(22), o, { wide: 0.24, bend: 0.06 * sx * sy });
    out += leaf(...P(cu + R * 0.1, cv + R * 0.6), s * 0.26, A(70), o, { wide: 0.24, bend: -0.06 * sx * sy });
    out += bloom(...P(s * 0.66, Math.max(R2 * 0.8 + edge, s * 0.17)), R2, o, { tilt: tilt(-16), seed: seed + 1, open: 0.7 });
    out += bloom(...P(Math.max(R3 + edge * 0.6, s * 0.17), s * 0.64), R3, o, { tilt: tilt(20), seed: seed + 2 });
    out += bloom(...P(cu, cv), R, o, { tilt: tilt(8), seed });
    return out;
  }
  if (s >= 22) {
    // a bloom over the frame's corner, a smaller one along the edge (or the side, by corner), a
    // bud beyond it, and leaves
    const R = s * 0.25;
    const cu = Math.max(R + edge * 0.6, s * 0.35);
    const cv = Math.max(R * 0.8 + edge, s * 0.31);
    const R2 = s * 0.14;
    const alongEdge = which === "tr" || which === "bl";
    out += leaf3(...P(cu + R * 0.3, cv - R * 0.1), s * 0.46, A(alongEdge ? 4 : 30), o, { curl: sx * sy });
    out += leaf3(...P(cu - R * 0.1, cv + R * 0.4), s * 0.46, A(alongEdge ? 60 : 92), o, { curl: -sx * sy });
    if (alongEdge) {
      out += bud(...P(s * 0.9, Math.max(edge + s * 0.06, s * 0.13)), s * 0.055, A(-6), o, { stem: 4 });
      out += bloom(...P(s * 0.68, Math.max(R2 * 0.8 + edge, s * 0.18)), R2, o, { tilt: tilt(-16), seed: seed + 1, open: 0.7 });
    } else {
      out += bud(...P(Math.max(edge + s * 0.06, s * 0.12), s * 0.9), s * 0.055, A(96), o, { stem: 4 });
      out += bloom(...P(Math.max(R2 + edge * 0.6, s * 0.18), s * 0.67), R2, o, { tilt: tilt(18), seed: seed + 1, open: 0.7 });
    }
    out += bloom(...P(cu, cv), R, o, { tilt: tilt(8), seed });
    return out;
  }
  if (s >= 13) {
    // a small bloom with two leaves
    const R = s * 0.26;
    const c = Math.max(R + edge, s * 0.38);
    out += leaf(...P(c + R * 0.4, c + R * 0.1), s * 0.36, A(24), o, { wide: 0.26 });
    out += leaf(...P(c + R * 0.1, c + R * 0.4), s * 0.36, A(66), o, { wide: 0.26, bend: -0.06 });
    out += bloom(...P(c, c), R, o, { tilt: tilt(10), seed });
    return out;
  }
  // a bud and a leaf
  out += leaf(...P(s * 0.3, s * 0.34), s * 0.6, A(40), o);
  out += bud(...P(s * 0.45, s * 0.45), s * 0.13, A(45), o, { stem: 1.5 });
  return out;
}

/* ---------- the art ---------- */

const art = {
  // Small peonies, buds and loose petals, scattered: the favor-tag backs.
  defs(o) {
    const T = 22;
    const c = inks(o);
    const petal = (x, y, len, deg) => `<g transform="translate(${x} ${y}) rotate(${deg})"><path d="M0 0C${r(len * 0.3)} ${r(-len * 0.45)} ${r(len * 0.9)} ${r(-len * 0.4)} ${len} 0C${r(len * 0.85)} ${r(len * 0.35)} ${r(len * 0.3)} ${r(len * 0.4)} 0 0Z" fill="${c.rose}" fill-opacity=".5"/></g>`;
    const tile = bloom(6, 6, 3.6, o, { seed: 5, tilt: -10, under: false }) +
      leaf(8.6, 8.4, 4, 30, o, { under: false }) +
      bloom(17, 17, 3, o, { seed: 9, tilt: 14, under: false }) +
      leaf(14.4, 18.6, 3.6, 160, o, { under: false }) +
      bud(17.5, 5.5, 1.2, -50, o, { stem: 1.4, under: false }) +
      petal(4, 16, 2.2, -30) + petal(12, 11.5, 1.8, 60);
    return `<pattern id="peony-scatter-${o.stock || "x"}" width="${T}" height="${T}" patternUnits="userSpaceOnUse">${tile}</pattern>`;
  },

  // Peony clusters in the corners: lush in large corners, a single bloom or a bud in small ones.
  corner(w, h, size, which, o) {
    return cluster(w, h, size, which, o);
  },

  // The rose-gold hairline frame: the scalloped edge, and a finer plain line just inside it.
  frame(w, h, margin, o) {
    const sw = r(clamp(margin * 0.028, 0.13, 0.24));
    const d = o.shape(margin, margin, w - 2 * margin, h - 2 * margin);
    let s = `<path d="${d}" fill="none" stroke="${o.line}" stroke-width="${sw}"/>`;
    if (o.card === "scallop" && Math.min(w, h) >= 40) {
      const g = clamp(Math.min(w, h) * 0.012, 0.9, 2);
      const k = Math.min(w, h) * 0.02;
      const x0 = margin + g;
      const y0 = margin + g;
      const x1 = w - margin - g;
      const y1 = h - margin - g;
      s += `<path d="M${r(x0 + k)} ${r(y0)}H${r(x1 - k)}Q${r(x1)} ${r(y0)} ${r(x1)} ${r(y0 + k)}V${r(y1 - k)}Q${r(x1)} ${r(y1)} ${r(x1 - k)} ${r(y1)}H${r(x0 + k)}Q${r(x0)} ${r(y1)} ${r(x0)} ${r(y1 - k)}V${r(y0 + k)}Q${r(x0)} ${r(y0)} ${r(x0 + k)} ${r(y0)}Z" fill="none" stroke="${o.line}" stroke-opacity=".7" stroke-width="${r(sw * 0.6)}"/>`;
    }
    return s;
  },

  // Rose-gold hairlines tapering in from each side to a small blush bloom between two leaves.
  divider(cx, cy, half, o) {
    const R = clamp(half * 0.1, 1.3, 1.8);
    const gap = R * 3.4;
    const len = Math.max(2, half - gap);
    const sw = 0.16;
    const taper = (dir) => {
      const x0 = cx + dir * gap;
      const x1 = cx + dir * (gap + len);
      return `<path d="M${r(x0)} ${r(cy - sw / 2)}L${r(x1)} ${r(cy)}L${r(x0)} ${r(cy + sw / 2)}Z" fill="${o.line}"/>` +
        `<circle cx="${r(x1 + dir * 0.7)}" cy="${r(cy)}" r=".22" fill="${o.line}"/>`;
    };
    return taper(-1) + taper(1) +
      leaf(cx - R * 0.6, cy + R * 0.2, R * 2.3, 168, o, { under: false, op: 0.5 }) +
      leaf(cx + R * 0.6, cy + R * 0.2, R * 2.3, 12, o, { under: false, op: 0.5 }) +
      bloom(cx, cy, R, o, { seed: 21, under: false });
  },

  // A peony with a bud and leaves; a single bloom when small; three petals and a gold dot when tiny.
  motif(cx, cy, size, o) {
    const c = inks(o);
    if (size < 4) {
      // three overlapping petals and a gold dot: a peony in miniature (the calendar's day mark)
      const q = size * 0.24;
      let t = "";
      for (const a of [-90, 30, 150]) t += `<circle cx="${r(cx + Math.cos(a * DEG) * q * 0.7)}" cy="${r(cy + Math.sin(a * DEG) * q * 0.7)}" r="${r(q)}" fill="${c.rose}" fill-opacity=".5"/>`;
      return t + `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(q * 0.35)}" fill="${c.gold}"/>`;
    }
    if (size < 11) return bloom(cx, cy, size * 0.45, o, { seed: 31, under: false });
    const R = size * 0.3;
    return leaf3(cx - size * 0.06, cy + size * 0.12, size * 0.5, 200, o, { under: false }) +
      leaf3(cx + size * 0.06, cy + size * 0.12, size * 0.5, -20, o, { under: false }) +
      bud(cx + size * 0.34, cy - size * 0.2, size * 0.075, -40, o, { stem: 2.4, under: false }) +
      bloom(cx - size * 0.02, cy + size * 0.02, R, o, { seed: 41, tilt: -6 });
  },

  // The initials in Playfair italic, a Parisienne "&" between, in a rose-gold hairline ring with a
  // small peony and leaves resting on its lower left.
  monogram(cx, cy, size, initials, o) {
    const H = size;
    const R = H * 0.38;
    const sw = r(clamp(H * 0.008, 0.13, 0.24));
    let s = `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R)}" fill="none" stroke="${o.line}" stroke-width="${sw}"/>` +
      `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R - H * 0.035)}" fill="none" stroke="${o.line}" stroke-opacity=".6" stroke-width="${r(sw * 0.6)}"/>`;
    const fs = r(H * 0.25);
    const base = r(cy + H * 0.07);
    const t = (tx, ch) => `<text x="${r(tx)}" y="${base}" text-anchor="middle" font-family="${DISPLAY}" font-style="italic" font-size="${fs}" fill="${o.names}">${ch}</text>`;
    s += t(cx - R * 0.5, initials[0]) + t(cx + R * 0.5, initials[1]);
    s += `<text x="${r(cx)}" y="${r(cy + H * 0.06)}" text-anchor="middle" font-family="${SCRIPT}" font-size="${r(H * 0.2)}" fill="${o.accent}">&amp;</text>`;
    // the peony on the ring's lower left, leaves either side along the ring
    const a = 128 * DEG;
    const bx = cx + Math.cos(a) * R;
    const by = cy + Math.sin(a) * R;
    const Rb = H * 0.12;
    s += leaf(bx + Rb * 0.5, by + Rb * 0.25, H * 0.2, 18, o, { op: 0.5 }) +
      leaf(bx - Rb * 0.2, by - Rb * 0.5, H * 0.2, -108, o, { op: 0.5 }) +
      bloom(bx, by, Rb, o, { seed: 51, tilt: -8 });
    return s;
  },

  // The scattered peonies filling the rect, drawn smaller on small areas.
  pattern(x, y, w, h, opacity, o) {
    const k = clamp(Math.min(w, h) / 100, 0.45, 1.3);
    const fill = `url(#peony-scatter-${o.stock || "x"})`;
    return `<g opacity="${r(Math.min(1, opacity) * 0.5)}" transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="${fill}"/></g>`;
  },

  // A rose-gold hairline around the photo, in its own shape, with a finer second line.
  photoFrame(x, y, w, h, o) {
    const g = 1.6;
    const one = `<path d="${o.shape(x - g, y - g, w + 2 * g, h + 2 * g)}" fill="none" stroke="${o.line}" stroke-width=".22"/>`;
    // a finer second line outside it, on larger windows only
    if (Math.min(w, h) < 45) return one;
    return one + `<path d="${o.shape(x - g - 0.9, y - g - 0.9, w + 2 * g + 1.8, h + 2 * g + 1.8)}" fill="none" stroke="${o.line}" stroke-opacity=".55" stroke-width=".12"/>`;
  },
};

export default withArtDefaults(art);
