// Pure ES module: usable from Node and the browser.
// Emerald Arabesque: tokens and art for the core pieces, deep emerald and gold on parchment.
// Every drawing is an original geometric construction in code:
//   the mihrab   an ogee niche arch (round shoulders rising to a pointed, reversed tip) inside a
//                gold rectangular border, as on a prayer-niche panel;
//   the khatam   an eight-point star made of two squares, set in a lattice of octagons (the texture);
//   arabesque    gold vine scrolls (islimi): one stem waving along the band, with branches that
//                curl into spirals ending in buds, and a hooked half-palmette leaf on each crest.
// There is no calligraphy and no Arabic script: the bismillah is the engine's own Latin line.
import { withArtDefaults } from "../../engine/core/makeCorePieces.js";
import { marginsFor } from "../../engine/core/layout.js";
import { mix } from "../../engine/core/tokens.js";

const r = (n) => Math.round(n * 100) / 100;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DEG = Math.PI / 180;

export const tokens = {
  palette: {
    paper: "#F6F1E4",
    ink: "#10372B",
    names: "#10372B",
    accent: "#1F6B52",
    accent2: "#C8A24A",
    // kickers: an antique gold deep enough to read (5.3:1 on parchment); the gold accent2 is 2.1:1
    muted: "#7D5F1E",
    // rules the pieces draw (writing lines, the calendar rule, the hole mark): a deeper gold
    line: "#A8863A",
    // small capital labels (event labels, menu courses, programme times)
    label: "#7D5F1E",
    // the small script lines and the bismillah: the emerald (5.7:1)
    script: "#1F6B52",
  },
  fonts: {
    // Cinzel Decorative, under a name of its own: its licence reserves "Cinzel" (see fonts.css)
    display: "Arabesque Display, Georgia, serif",
    serif: "Amiri, Georgia, serif",
    sans: "Jost, system-ui, sans-serif",
    // Aref Ruqaa's Latin, with Latin text only (its Arabic is never used)
    script: "Aref Ruqaa, Georgia, serif",
  },
  card: "arch",
  stocks: [
    { id: "parchment", label: "Parchment card", color: "#F6F1E4", labelColor: "#7D5F1E", scriptColor: "#1F6B52" },
    { id: "white", label: "White card", color: "#FFFFFF", labelColor: "#7D5F1E", scriptColor: "#1F6B52" },
    {
      id: "emerald", label: "Emerald card", color: "#10372B", labelColor: "#E3CB8A", scriptColor: "#D9BC6E",
      ink: "#F6F1E4", names: "#F6F1E4", accent: "#D9BC6E", accent2: "#C8A24A", muted: "#E3CB8A", line: "#C8A24A",
      // the calendar's day disc: a lighter emerald (the gold mixed into the green read olive); the
      // ivory number on it is 5.6:1
      dayColor: "#2E6B52",
    },
  ],
  // Cinzel Decorative capitals for the names (static 400 and 700 only), Amiri for the text, Jost
  // kickers widely tracked. Cinzel's 1 and 0 read as I and O, so dates and numbers are set in
  // Amiri's lining figures. Aref Ruqaa ships its regular weight only, so it is never set bold.
  type: {
    kicker: { weight: 500, track: 0.24 },
    label: { weight: 600, track: 0.18 },
    names: { weight: 400, track: 0.04 },
    fullname: { weight: 400, track: 0.02 },
    amp: { font: "display", weight: 400 },
    title: { weight: 400 },
    script: { weight: 400 },
    body: { weight: 400 },
    detail: { weight: 700 },
    // Amiri has 400 and 700: the programme, the dishes and the calendar's days ask for the 700
    // they print in, not the default 600 the browser would round up to it
    item: { weight: 700 },
    calDay: { weight: 700 },
    small: { weight: 400 },
    date: { font: "serif", weight: 700, nums: "lining-nums" },
    bigdate: { font: "serif", weight: 400, nums: "lining-nums" },
    number: { font: "serif", weight: 400, nums: "lining-nums" },
    // Cinzel Decorative has no italic: the calendar's month stands upright
    calMonth: { italic: false, weight: 400 },
  },
  // Average advances measured from the font files on the long-name fixture and real lines, plus a
  // margin (Cinzel Decorative is wide). Aref Ruqaa's Latin is Euler, whose M and W are twice its
  // average letter, so its letters are listed one by one (advance + 7 %, checked in Chromium):
  // "Menu" is not underestimated in the menu's narrow title band, and "Selamat Datang" still fits
  // the banner on one line. The titles (fonts.title defaults to the script) use the same widths.
  metrics: {
    display: { em: 0.74, caps: 0.8 },
    serif: { em: 0.53, caps: 0.74 },
    sans: { em: 0.56, caps: 0.77 },
    script: {
      em: 0.56,
      caps: 0.8,
      glyphs: {
        A: 0.79, B: 0.61, C: 0.68, D: 0.8, E: 0.56, F: 0.48, G: 0.71, H: 0.77, I: 0.31, J: 0.29, K: 0.64, L: 0.54, M: 1.04,
        N: 0.8, O: 0.8, P: 0.57, Q: 0.8, R: 0.59, S: 0.53, T: 0.6, U: 0.78, V: 0.77, W: 1.14, X: 0.67, Y: 0.64, Z: 0.65,
        a: 0.59, b: 0.57, c: 0.5, d: 0.6, e: 0.51, f: 0.36, g: 0.56, h: 0.64, i: 0.35, j: 0.32, k: 0.56, l: 0.33, m: 0.94,
        n: 0.68, o: 0.58, p: 0.61, q: 0.55, r: 0.46, s: 0.42, t: 0.43, u: 0.69, v: 0.54, w: 0.87, x: 0.53, y: 0.62, z: 0.51,
        " ": 0.17, ",": 0.26, ".": 0.3, "&": 0.8, "'": 0.23, "-": 0.39,
      },
    },
  },
  texture: { backs: 0.16, banner: 0.14 },
  emblem: 28,
};

const DISPLAY = tokens.fonts.display;

/* ---------- colour ---------- */

// The colours the art draws in on a stock: gold for the arabesque and the border, emerald for the
// arch line, paper for the leaf veins.
function inks(o) {
  if (o.dark) {
    return {
      gold: o.accent2,
      goldSoft: mix(o.accent2, o.paper, 0.45),
      emer: mix(o.paper, "#8FC4AC", 0.55),
      vein: o.paper,
      lattice: o.accent2,
    };
  }
  return {
    gold: o.accent2,
    goldSoft: mix(o.accent2, o.paper, 0.5),
    emer: o.accent,
    vein: o.paper,
    lattice: mix(o.accent2, o.ink, 0.3),
  };
}

/* ---------- small geometry ---------- */

const pt = (p) => `${r(p[0])} ${r(p[1])}`;
// a cubic Bézier sampled into n + 1 points
function cubic(p0, p1, p2, p3, n = 16) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}
// A spiral about c from angle a0 (degrees, y down), radius r0, turning `turns` times in direction
// dir (1: clockwise on the page) while the radius shrinks to `end` of r0.
function spiral(c, r0, a0, turns, dir, end = 0.3, n = 36) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = (a0 + dir * 360 * turns * t) * DEG;
    const rr = r0 * (1 - (1 - end) * Math.pow(t, 0.85));
    out.push([c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a)]);
  }
  return out;
}
// A filled stroke along a polyline, w0 wide at its start and w1 at its end (a brush stroke).
function ribbon(pts, w0, w1) {
  const n = pts.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * (i / (n - 1))) / 2;
    left.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w]);
    right.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w]);
  }
  const ring = [...left, ...right.reverse()];
  return `M${ring.map(pt).join("L")}Z`;
}
const line = (pts) => `M${pts.map(pt).join("L")}`;

/* ---------- the mihrab arch ---------- */

// The arch's proportions for a box: upright boxes get round shoulders rising to a reversed (ogee)
// tip; wide boxes (the guest book, wish cards) get low shoulders, a long, gently rising top and the
// same tip, so the guest book's rows stay clear (as Eucalyptus' wide frame does).
export function mihrabParams(bw, bh) {
  if (bw > bh * 1.15) return { Rs: bh * 0.34, thI: 4, tipW: clamp(bw * 0.09, 6, 30), rise: clamp(bh * 0.07, 2.5, 14), thA: 60, k1: 0.5, k2: 0.5 };
  const a = bw / 2;
  return { Rs: 0.62 * a, thI: 14, tipW: null, rise: 0.22 * a, thA: 60, k1: 0.5, k2: 0.5 };
}

/**
 * The mihrab in the box (x0, y0, bw, bh): its apex on the box's top edge, its sides on the box's
 * sides, a flat floor. Returns { d, pts, half(y), cx, apex, ys }: the path, the outline of the top
 * (left side, over the apex, right side) as points, and the half width at a height.
 * It holds the engine's round arch everywhere text goes: the layout keeps text p mm inside that
 * round arch and 0.22 R below its crown, and this arch stays 1.9 mm or more outside that
 * (shoulders of 0.7 a left only 0.9 mm at the top line of a 88 x 107 card).
 */
export function mihrab(x0, y0, bw, bh, P = mihrabParams(bw, bh)) {
  const a = bw / 2;
  const cx = x0 + a;
  const sI = Math.sin(P.thI * DEG);
  const cI = Math.cos(P.thI * DEG);
  const I1x = x0 + P.Rs * (1 - sI);
  const tipW = P.tipW == null ? cx - I1x : Math.min(P.tipW, cx - I1x);
  const I2 = [cx - tipW, y0 + P.rise];
  const I1 = [I1x, I2[1] + (I2[0] - I1x) * Math.tan(P.thI * DEG)];
  const ys = I1[1] + P.Rs * cI;
  const L = Math.hypot(tipW, P.rise);
  const Q1 = [I2[0] + cI * L * P.k1, I2[1] - sI * L * P.k1];
  const Q2 = [cx - Math.cos(P.thA * DEG) * L * P.k2, y0 + Math.sin(P.thA * DEG) * L * P.k2];
  const apex = [cx, y0];
  const yb = y0 + bh;
  // the left half, from the floor up to the apex
  const left = [[x0, yb], [x0, ys]];
  for (let i = 1; i <= 24; i++) {
    const t = (180 - (90 - P.thI) * (i / 24)) * DEG;
    left.push([x0 + P.Rs + P.Rs * Math.cos(t), ys - P.Rs * Math.sin(t)]);
  }
  if (I2[0] - I1[0] > 0.01) left.push(I2);
  left.push(...cubic(I2, Q1, Q2, apex, 24).slice(1));
  const mirror = (p) => [2 * cx - p[0], p[1]];
  const pts = [...left, ...left.slice(0, -1).reverse().map(mirror)];
  const m = (p) => pt(mirror(p));
  const d = `M${r(x0)} ${r(yb)}V${r(ys)}A${r(P.Rs)} ${r(P.Rs)} 0 0 1 ${pt(I1)}L${pt(I2)}C${pt(Q1)} ${pt(Q2)} ${pt(apex)}` +
    `C${m(Q2)} ${m(Q1)} ${m(I2)}L${m(I1)}A${r(P.Rs)} ${r(P.Rs)} 0 0 1 ${r(x0 + bw)} ${r(ys)}V${r(yb)}Z`;
  const half = (y) => {
    if (y >= ys) return a;
    if (y < y0) return 0;
    for (let i = 2; i < left.length; i++) {
      const p = left[i - 1];
      const q = left[i];
      if ((p[1] - y) * (q[1] - y) <= 0) {
        const t = (y - p[1]) / (q[1] - p[1] || 1e-9);
        return cx - (p[0] + t * (q[0] - p[0]));
      }
    }
    return 0;
  };
  return { d, pts, half, cx, apex, ys, x0, y0, bw, bh };
}
// The card's arch: the frame's mihrab for a card w x h with its frame m mm in.
export const cardArch = (w, h, m) => mihrab(m, m, w - 2 * m, h - 2 * m);
// The gap between the arch and the gold border outside it.
const borderGap = (w, h) => clamp(Math.min(w, h) * 0.011, 0.6, 1.6);

// The distance from (x, y) to the arch's outline, positive outside the arch (in the spandrel).
export function archDist(A, x, y) {
  let best = Infinity;
  const p = A.pts;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1];
    const [bx, by] = p[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  const inside = y >= A.y0 && Math.abs(x - A.cx) < A.half(y);
  return inside ? -best : best;
}

/* ---------- the eight-point star ---------- */

// The khatam: two squares turned 45 degrees to each other, R from the centre to each point,
// rotated so a point is at the top. As one outline (the star's 16 sides).
function starPts(cx, cy, R, rot = 0) {
  const ri = R * Math.cos(45 * DEG) / Math.cos(22.5 * DEG);
  const out = [];
  for (let i = 0; i < 16; i++) {
    const a = (rot - 90 + i * 22.5) * DEG;
    const rr = i % 2 ? ri : R;
    out.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return out;
}
const star = (cx, cy, R, rot = 0) => `M${starPts(cx, cy, R, rot).map(pt).join("L")}Z`;
// The two squares themselves (their sides cross inside, showing the octagon at the heart).
function squares(cx, cy, R, rot = 0) {
  let s = "";
  for (const off of [0, 45]) {
    const q = [0, 1, 2, 3].map((i) => {
      const a = (rot + off - 90 + i * 90) * DEG;
      return [cx + R * Math.cos(a), cy + R * Math.sin(a)];
    });
    s += `M${q.map(pt).join("L")}Z`;
  }
  return s;
}

/* ---------- arabesque ---------- */

// A half-palmette leaf (rumi): from base along dir (degrees) for len, bending toward side (1 or -1)
// and ending in a hooked tip; W its widest. Returns its outline path.
function rumi(base, dir, len, W, side = 1, hook = 1) {
  const a = dir * DEG;
  const b = (dir + side * 38) * DEG;
  const c = (dir + side * 95 * hook) * DEG;
  const p1 = [base[0] + Math.cos(a) * len * 0.45, base[1] + Math.sin(a) * len * 0.45];
  const tip = [p1[0] + Math.cos(b) * len * 0.5, p1[1] + Math.sin(b) * len * 0.5];
  const hookPt = [tip[0] + Math.cos(c) * len * 0.16, tip[1] + Math.sin(c) * len * 0.16];
  const cl = cubic(base, p1, [tip[0] - Math.cos(b) * len * 0.2, tip[1] - Math.sin(b) * len * 0.2], tip, 14);
  // the width swells, then thins into the hook
  const n = cl.length;
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const p = cl[Math.max(0, i - 1)];
    const q = cl[Math.min(n - 1, i + 1)];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = -(q[1] - p[1]) / l;
    const ny = (q[0] - p[0]) / l;
    const t = i / (n - 1);
    const w = W * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)), 0.75) * (1 - 0.35 * t);
    // the outer edge (away from the bend) swells more than the inner one
    L.push([cl[i][0] + nx * w * (side > 0 ? 0.35 : 0.65), cl[i][1] + ny * w * (side > 0 ? 0.35 : 0.65)]);
    R.push([cl[i][0] - nx * w * (side > 0 ? 0.65 : 0.35), cl[i][1] - ny * w * (side > 0 ? 0.65 : 0.35)]);
  }
  const ring = [...L, hookPt, ...R.reverse()];
  return { d: `M${ring.map(pt).join("L")}Z`, vein: line(cl.slice(2, n - 3)), pts: ring };
}

// Resample a polyline every `step` mm, with each point's unit tangent and left normal (y down:
// the normal is the tangent turned a quarter anticlockwise on the page).
function resample(pts, step) {
  const out = [];
  let acc = 0;
  let next = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const l = Math.hypot(bx - ax, by - ay);
    if (!l) continue;
    while (next <= acc + l) {
      const t = (next - acc) / l;
      out.push({ p: [ax + t * (bx - ax), ay + t * (by - ay)], t: [(bx - ax) / l, (by - ay) / l], s: next });
      next += step;
    }
    acc += l;
  }
  for (const q of out) q.n = [q.t[1], -q.t[0]];
  return out;
}
// A moving average over k neighbours of f(q) for every point of a resampled list.
function smooth(list, k, f) {
  return list.map((_, i) => {
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(list.length - 1, i + k); j++) {
      const v = f(list[j]);
      sx += v[0];
      sy += v[1];
      n++;
    }
    return [sx / n, sy / n];
  });
}

/**
 * A vine scroll (rinceau) along a guide: one stem waving from side to side of the band, and in the
 * hollow under each crest a branch that curls into a spiral, ending in a bud; a half-palmette leaf
 * rides on each crest. G: the guide resampled (p, t, n, s), hw: the band's half width at each point.
 * opts: wStem (mm), first (the side of the first crest, 1 along n, -1 against it), maxR.
 */
function runningScroll(G, hw, o, { wStem = 0.4, first = 1, maxR = 9, minR = 0.7, wave = 2.6, inside = () => true, drawn = null } = {}) {
  const c = inks(o);
  if (G.length < 4) return "";
  const s0 = G[0].s;
  const total = G[G.length - 1].s - s0;
  const step = G[1].s - G[0].s;
  const idx = (s) => Math.max(0, Math.min(G.length - 1, Math.round((s - s0) / step)));
  // the guide and the band's half width, interpolated between samples
  const lerp = (s) => {
    const f = clamp((s - s0) / step, 0, G.length - 1);
    const i = Math.min(G.length - 2, Math.floor(f));
    return [i, f - i];
  };
  const hAt = (s) => {
    const [i, t] = lerp(s);
    return hw[i] * (1 - t) + hw[i + 1] * t;
  };
  const off = (s, y) => {
    const [i, t] = lerp(s);
    const a = G[i];
    const b = G[i + 1];
    const px = a.p[0] * (1 - t) + b.p[0] * t;
    const py = a.p[1] * (1 - t) + b.p[1] * t;
    const nx = a.n[0] * (1 - t) + b.n[0] * t;
    const ny = a.n[1] * (1 - t) + b.n[1] * t;
    const nl = Math.hypot(nx, ny) || 1;
    return [px + (nx / nl) * y, py + (ny / nl) * y];
  };
  // the wave's phase: a half wave is about `wave` half widths long, so wide stretches of the band
  // get large scrolls and narrow ones small scrolls; N half waves fit the guide exactly
  const lamAt = (s) => wave * clamp(hAt(s), minR / 0.6, maxR / 0.6);
  const phase = [0];
  for (let i = 1; i < G.length; i++) phase.push(phase[i - 1] + step / lamAt(G[i].s));
  const N = Math.max(1, Math.round(phase[phase.length - 1]));
  const scale = N / phase[phase.length - 1];
  const kOf = (s) => {
    const [i, t] = lerp(s);
    return (phase[i] * (1 - t) + phase[i + 1] * t) * scale;
  };
  // the s where the phase reaches k (k a number of half waves)
  const sOf = (k) => {
    let lo = s0;
    let hi = s0 + total;
    for (let j = 0; j < 30; j++) {
      const mid = (lo + hi) / 2;
      if (kOf(mid) < k) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const amp = (s) => Math.min(hAt(s) * 0.5, maxR * 0.8);
  const stem = [];
  const fine = step / 2;
  for (let s = s0; s <= s0 + total + 1e-6; s += fine) {
    const k = kOf(s);
    stem.push(off(s, first * amp(s) * Math.sin(Math.PI * k) * Math.min(1, k * 3, (N - k) * 3)));
  }
  const sm0 = smooth(stem, 4, (p) => p);
  stem.splice(0, stem.length, ...sm0);
  const sIdx = (s) => Math.max(0, Math.min(stem.length - 1, Math.round((s - s0) / fine)));
  let out = `<path d="${ribbon(stem, wStem, wStem)}" fill="${c.gold}"/>`;
  if (drawn) drawn.push(...stem);
  const vein = r(Math.max(0.08, wStem * 0.3));
  for (let k = 0; k < N; k++) {
    const sm = sOf(k + 0.5);
    const lam = sOf(k + 1) - sOf(k);
    const sig = first * (k % 2 ? -1 : 1);
    const h = hAt(sm);
    const rho = Math.min(maxR, h * 0.62, lam * 0.38);
    if (rho < minR) continue;
    const q = G[idx(sm)];
    const C = off(sm, -sig * (h - rho - wStem));
    const top = [C[0] + sig * q.n[0] * rho, C[1] + sig * q.n[1] * rho];
    // the branch leaves the stem on the rise before the crest and meets the spiral's top
    const sb = sm - lam * 0.3;
    const b0 = stem[sIdx(sb)];
    const b1 = stem[Math.min(stem.length - 1, sIdx(sb) + 1)];
    const bt = [b1[0] - b0[0], b1[1] - b0[1]];
    const bl = Math.hypot(bt[0], bt[1]) || 1;
    const L = Math.hypot(top[0] - b0[0], top[1] - b0[1]);
    const branch = cubic(b0, [b0[0] + (bt[0] / bl) * L * 0.5, b0[1] + (bt[1] / bl) * L * 0.5], [top[0] - q.t[0] * L * 0.5, top[1] - q.t[1] * L * 0.5], top, 12);
    const a0 = Math.atan2(top[1] - C[1], top[0] - C[0]) / DEG;
    const vel = [-Math.sin(a0 * DEG), Math.cos(a0 * DEG)];
    const dir = vel[0] * q.t[0] + vel[1] * q.t[1] >= 0 ? 1 : -1;
    const sp = spiral(C, rho, a0, 1.15, dir, 0.22, 40);
    const curl = [...branch, ...sp.slice(1)];
    if (drawn) drawn.push(...curl);
    out += `<path d="${ribbon(curl, wStem * 0.9, wStem * 0.35)}" fill="${c.gold}"/>`;
    const e = curl[curl.length - 1];
    out += `<circle cx="${r(e[0])}" cy="${r(e[1])}" r="${r(Math.max(wStem * 0.8, rho * 0.09))}" fill="${c.gold}"/>`;
    // a half-palmette on the crest, leaning on along the stem, its hook outward
    const cr = stem[sIdx(sm + lam * 0.04)];
    const cn = stem[Math.min(stem.length - 1, sIdx(sm + lam * 0.04) + 2)];
    const ang = Math.atan2(cn[1] - cr[1], cn[0] - cr[0]) / DEG;
    // turning toward +n on the page is anticlockwise: subtract the angle
    // a leaf that would leave the band is drawn smaller
    let lk = 1;
    let lf = rumi(cr, ang - sig * 16, Math.min(lam * 0.4, h * 0.85), Math.min(h * 0.16, lam * 0.08), -sig);
    while (lk > 0.4 && !lf.pts.every(([x, y]) => inside(x, y))) {
      lk *= 0.85;
      lf = rumi(cr, ang - sig * 16, Math.min(lam * 0.4, h * 0.85) * lk, Math.min(h * 0.16, lam * 0.08) * lk, -sig);
    }
    if (lk <= 0.4) continue;
    if (drawn) drawn.push(...lf.pts);
    out += `<path d="${lf.d}" fill="${c.gold}"/><path d="${lf.vein}" fill="none" stroke="${c.vein}" stroke-width="${vein}" stroke-linecap="round"/>`;
  }
  for (const e of [stem[0], stem[stem.length - 1]]) out += `<circle cx="${r(e[0])}" cy="${r(e[1])}" r="${r(wStem * 1.2)}" fill="${c.gold}"/>`;
  return out;
}

/**
 * The arabesque in one spandrel of the card's arch (left: sx 1, right: sx -1): a running scroll
 * along the middle of the space between the arch and the gold border.
 */
function spandrel(w, h, m, o, sx = 1) {
  const A = cardArch(w, h, m);
  const g = borderGap(w, h);
  const bx = m - g;
  const by = m - g;
  const wStem = clamp(Math.min(w, h) * 0.0028, 0.16, 0.5);
  const gapA = 0.9 + wStem;
  const gapB = 0.7 + wStem;
  // the left half of the arch, springing to apex
  const half = A.pts.slice(1, Math.ceil(A.pts.length / 2));
  const R = resample(half, 0.5);
  const mids = [];
  const hws = [];
  for (const q of R) {
    // outward is the tangent turned toward -x: for an upward, rightward path that is the left normal
    const n = [q.t[1], -q.t[0]];
    let t = Infinity;
    if (n[0] < -1e-6) t = Math.min(t, (q.p[0] - bx) / -n[0]);
    if (n[1] < -1e-6) t = Math.min(t, (q.p[1] - by) / -n[1]);
    if (!isFinite(t)) t = 0;
    const hw = Math.max(0, (t - gapA - gapB) / 2);
    mids.push([q.p[0] + n[0] * (gapA + hw), q.p[1] + n[1] * (gapA + hw)]);
    hws.push(hw);
  }
  const sm = smooth(smooth(mids, 10, (p) => p), 10, (p) => p);
  const sh = smooth(hws, 10, (v) => [v, 0]).map((v) => v[0]);
  // keep the stretch where the band is wide enough, from the side up to near the apex
  const minHw = clamp(Math.min(w, h) * 0.008, 0.5, 1.6);
  let i0 = sh.findIndex((v) => v >= minHw);
  let i1 = sh.length - 1;
  while (i1 > i0 && sh[i1] < minHw * 0.8) i1--;
  if (i0 < 0 || i1 - i0 < 8) return "";
  const G = resample(sm.slice(i0, i1 + 1), 0.4);
  const hw = G.map((q) => {
    let best = 0;
    let bd = Infinity;
    for (let k = i0; k <= i1; k++) {
      const d = Math.hypot(sm[k][0] - q.p[0], sm[k][1] - q.p[1]);
      if (d < bd) {
        bd = d;
        best = sh[k];
      }
    }
    return best;
  });
  const maxR = clamp(Math.min(w, h) * 0.05, 2, 9);
  const inside = (x, y) => x >= bx + 0.5 && y >= by + 0.5 && archDist(A, x, y) >= gapA - 0.2;
  const drawn = [];
  let s = runningScroll(G, hw, o, { wStem, first: -1, maxR, inside, drawn });
  // a rosette in the corner of the spandrel, as large as the free space there allows
  const free = (x, y) => Math.min(x - bx, y - by, archDist(A, x, y) - gapA, ...drawn.map((p) => Math.hypot(p[0] - x, p[1] - y)));
  let best = { R: 0 };
  for (let d = 0.5; d < 30; d += 0.25) {
    const R = free(bx + d, by + d) - Math.max(0.6, wStem * 2);
    if (R > best.R) best = { R, x: bx + d, y: by + d };
  }
  if (best.R >= 1) s += rosette(best.x, best.y, Math.min(best.R, maxR * 0.9), o);
  if (sx < 0) s = `<g transform="translate(${r(w)} 0) scale(-1 1)">${s}</g>`;
  return s;
}

// A small rosette: a gold eight-point star with an emerald star inside it and a gold heart.
function rosette(cx, cy, R, o) {
  const c = inks(o);
  const sw = r(clamp(R * 0.08, 0.12, 0.3));
  return `<path d="${star(cx, cy, R, 22.5)}" fill="${o.paper}" stroke="${c.gold}" stroke-width="${sw}" stroke-linejoin="round"/>` +
    `<path d="${star(cx, cy, R * 0.62, 22.5)}" fill="${c.emer}"/>` +
    `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R * 0.16)}" fill="${c.gold}"/>`;
}

/**
 * The corner piece at the frame corner (x, y), size S, its arms along +sx and +sy: a running scroll
 * on a quarter curve round the corner and a star in the corner.
 */
function cornerPiece(x, y, S, sx, sy, o) {
  const wStem = clamp(S * 0.014, 0.16, 0.42);
  const R = S * 0.13;
  const cxy = [x + sx * R * 1.1, y + sy * R * 1.1];
  let s = "";
  // an arm along each edge, from the rosette outward, its first scroll curling into the card
  for (const [ax, ay] of [[1, 0], [0, 1]]) {
    const p0 = [cxy[0] + sx * ax * R * 1.25, cxy[1] + sy * ay * R * 1.25];
    const p1 = [x + sx * ax * S * 0.98 + sx * ay * R * 0.2, y + sy * ay * S * 0.98 + sy * ax * R * 0.2];
    const G = resample([p0, p1], 0.3);
    // the side of +n that points into the card
    const n = G[0].n;
    const into = n[0] * sx * ay + n[1] * sy * ax > 0 ? 1 : -1;
    const hw = G.map((q, i) => S * 0.15 * (1 - 0.35 * (i / G.length)));
    s += runningScroll(G, hw, o, { wStem, first: into, maxR: S * 0.1, wave: 2.1 });
  }
  return s + rosette(cxy[0], cxy[1], R, o);
}

/* ---------- the art ---------- */

const art = {
  // The lattice: regular octagons edge to edge, an eight-point star in each, small squares between.
  defs(o) {
    const c = inks(o);
    const T = 12;
    const h = T / 2;
    const R8 = h / Math.cos(22.5 * DEG);
    const oct = [];
    for (let i = 0; i < 8; i++) {
      const a = (22.5 + i * 45) * DEG;
      oct.push([h + R8 * Math.cos(a), h + R8 * Math.sin(a)]);
    }
    const sw = 0.16;
    const tile = `<path d="M${oct.map(pt).join("L")}Z" fill="none" stroke="${c.lattice}" stroke-width="${sw}"/>` +
      `<path d="${squares(h, h, h * 0.97, 0)}" fill="none" stroke="${c.lattice}" stroke-width="${sw}" stroke-linejoin="round"/>` +
      `<circle cx="${h}" cy="${h}" r="${r(h * 0.12)}" fill="none" stroke="${c.lattice}" stroke-width="${sw}"/>` +
      [[0, 0], [T, 0], [0, T], [T, T]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".45" fill="${c.lattice}"/>`).join("");
    return `<pattern id="arabesque-khatam-${o.stock || "x"}" width="${T}" height="${T}" patternUnits="userSpaceOnUse">${tile}</pattern>`;
  },

  // The corner piece inside the frame's corners. On an arch card the top corners draw nothing: the
  // frame fills the arch's spandrels with arabesque instead.
  corner(w, h, size, which, o) {
    const { m } = marginsFor(w, h);
    const right = which === "tr" || which === "br";
    const bottom = which === "bl" || which === "br";
    // the top corners lie in the arch's spandrels, which the frame fills with arabesque
    if (!bottom && o.card === "arch") return "";
    const inset = m + Math.max(1.2, m * 0.25);
    const S = Math.min(size, clamp(Math.min(w, h) * 0.2, 10, 40)) - inset;
    if (S < 6) return "";
    return cornerPiece(right ? w - inset : inset, bottom ? h - inset : inset, S, right ? -1 : 1, bottom ? -1 : 1, o);
  },

  // The mihrab in emerald inside a gold border, with a small star where the tip meets the border.
  frame(w, h, margin, o) {
    const c = inks(o);
    const g = borderGap(w, h);
    const sw = r(clamp(Math.min(w, h) * 0.0022, 0.16, 0.34));
    const A = cardArch(w, h, margin);
    let s = `<rect x="${r(margin - g)}" y="${r(margin - g)}" width="${r(w - 2 * (margin - g))}" height="${r(h - 2 * (margin - g))}" fill="none" stroke="${c.gold}" stroke-width="${r(sw * 0.8)}"/>`;
    s += `<path d="${A.d}" fill="none" stroke="${c.emer}" stroke-width="${sw}"/>`;
    // a gold line just outside the arch, over the shoulders and the tip
    const go = clamp(g * 0.5, 0.45, 0.8);
    const G = cardArch(w, h, margin - go);
    const top = G.pts.filter((p) => p[1] <= G.ys + 0.01);
    s += `<path d="${line(top)}" fill="none" stroke="${c.gold}" stroke-width="${r(sw * 0.6)}"/>`;
    if (o.card === "arch") s += spandrel(w, h, margin, o, 1) + spandrel(w, h, margin, o, -1);
    const R = clamp(g * 1.05, 0.7, 1.6);
    s += `<path d="${star(A.cx, margin - g, R)}" fill="${o.paper}" stroke="${c.gold}" stroke-width="${r(sw * 0.8)}" stroke-linejoin="round"/>`;
    return s;
  },

  // A small eight-point star between fine gold rules that taper to a dot at each end.
  divider(cx, cy, half, o) {
    const c = inks(o);
    const R = clamp(half * 0.1, 1, 1.8);
    const gap = R * 1.7;
    const len = Math.max(3, half - gap - 1);
    let s = "";
    for (const d of [-1, 1]) {
      const x0 = cx + d * gap;
      const x1 = cx + d * (gap + len);
      s += `<path d="M${r(x0)} ${r(cy - 0.16)}L${r(x1)} ${r(cy)}L${r(x0)} ${r(cy + 0.16)}Z" fill="${c.gold}"/>`;
      s += `<circle cx="${r(x1 + d * 0.9)}" cy="${r(cy)}" r=".3" fill="${c.gold}"/>`;
    }
    s += `<path d="${star(cx, cy, R)}" fill="${c.gold}"/>`;
    s += `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R * 0.28)}" fill="${o.paper}"/>`;
    return s;
  },

  // The khatam rosette: a gold eight-point star over a second one turned half a point (a
  // sixteen-point silhouette), an emerald star and a gold heart inside; from 14 mm, a short vine
  // scroll reaches out on each side. A plain star when small (the calendar's day mark).
  // Wider than its box on purpose: from 14 mm the scrolls reach 1.05 x size each side of the centre
  // (about 2.1 x size across, 59 mm for the invitation's 28 mm emblem). The motif is only drawn
  // that large centred in a wide space (the invitation's emblem, the banner, the brochure cover, a
  // photo placeholder), where 2.2 x size still clears the frame and the corners; the art test holds
  // it to that width.
  motif(cx, cy, size, o) {
    const c = inks(o);
    if (size < 5) return `<path d="${star(cx, cy, size * 0.42)}" fill="${c.gold}"/>`;
    const wide = size >= 14;
    const R = size * (wide ? 0.36 : 0.46);
    const sw = r(clamp(size * 0.012, 0.15, 0.4));
    if (size < 12) {
      return `<path d="${star(cx, cy, R)}" fill="${o.paper}" stroke="${c.gold}" stroke-width="${sw}" stroke-linejoin="round"/>` +
        `<path d="${star(cx, cy, R * 0.55)}" fill="${c.emer}"/>`;
    }
    let s = "";
    if (wide) {
      // the scrolls: from the rosette's side points outward, curling up and down by turns
      for (const d of [-1, 1]) {
        const p0 = [cx + d * R * 1.02, cy];
        const p1 = [cx + d * size * 1.05, cy];
        const G = resample([p0, p1], 0.25);
        const hw = G.map((q, i) => size * 0.17 * (1 - 0.45 * (i / G.length)));
        s += runningScroll(G, hw, o, { wStem: clamp(size * 0.014, 0.18, 0.4), first: -1, maxR: size * 0.11, wave: 2.2 });
      }
    }
    s += `<path d="${star(cx, cy, R)}" fill="${c.goldSoft}" stroke="${c.gold}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    s += `<path d="${star(cx, cy, R * 0.74, 22.5)}" fill="${o.paper}" stroke="${c.gold}" stroke-width="${r(sw * 0.7)}" stroke-linejoin="round"/>`;
    s += `<path d="${star(cx, cy, R * 0.5)}" fill="${c.emer}"/>`;
    s += `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R * 0.15)}" fill="${c.gold}"/>`;
    return s;
  },

  // The initials in a small mihrab with a gold double line, a star at its tip.
  monogram(cx, cy, size, initials, o) {
    const c = inks(o);
    const W = size * 0.62;
    const H = size * 0.82;
    const x = cx - W / 2;
    const y = cy - H / 2;
    const sw = r(clamp(size * 0.01, 0.15, 0.3));
    const A = mihrab(x, y, W, H);
    const g = size * 0.035;
    const B = mihrab(x + g, y + g * 1.6, W - 2 * g, H - 2 * g);
    let s = `<path d="${A.d}" fill="${o.paper}" stroke="${c.gold}" stroke-width="${sw}"/>`;
    s += `<path d="${B.d}" fill="none" stroke="${c.emer}" stroke-width="${r(sw * 0.7)}"/>`;
    s += `<path d="${star(cx, y - size * 0.01, size * 0.035)}" fill="${c.gold}"/>`;
    const fs = r(size * 0.2);
    const base = r(cy + size * 0.1);
    const t = (tx, ch) => `<text x="${r(tx)}" y="${base}" text-anchor="middle" font-family="${DISPLAY}" font-size="${fs}" fill="${o.names}">${ch}</text>`;
    s += t(cx - W * 0.2, initials[0]) + t(cx + W * 0.2, initials[1]);
    s += `<path d="${star(cx, cy + size * 0.03, size * 0.022)}" fill="${c.gold}"/>`;
    return s;
  },

  // The lattice filling the rect, smaller on small areas. On a card's frame box (the texture of a
  // back or the banner) it is clipped to the mihrab, which the engine's own clip does not follow.
  pattern(x, y, w, h, opacity, o) {
    const k = clamp(Math.min(w, h) / 90, 0.45, 1.3);
    const fill = `url(#arabesque-khatam-${o.stock || "x"})`;
    const body = `<g opacity="${r(Math.min(1, opacity) * 0.55)}" transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="${fill}"/></g>`;
    const W = w + 2 * x;
    const H = h + 2 * y;
    if (x > 0 && Math.abs(x - y) < 0.01 && Math.abs(marginsFor(W, H).m - x) < 0.01) {
      const A = cardArch(W, H, x);
      const id = `arabesque-mclip-${hash(A.d)}`;
      return `<clipPath id="${id}"><path d="${A.d}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
    }
    return body;
  },

  // A gold line around the photo in its own shape, and a small star on its crown.
  photoFrame(x, y, w, h, o) {
    const c = inks(o);
    const g = 0.9;
    let s = `<path d="${o.shape(x - g, y - g, w + 2 * g, h + 2 * g)}" fill="none" stroke="${c.gold}" stroke-width="${r(clamp(Math.min(w, h) * 0.006, 0.18, 0.35))}"/>`;
    // the crown star reaches 2.1 mm out: only on windows wider than the favor tag's panel (33.8 mm),
    // whose frame must stay within 1.6 mm of its window
    if (Math.min(w, h) >= 40) s += `<path d="${star(x + w / 2, y - g, 1.2)}" fill="${o.paper}" stroke="${c.gold}" stroke-width=".2" stroke-linejoin="round"/>`;
    return s;
  },
};

// A short, stable id for a path.
function hash(s) {
  let a = 5381;
  for (let i = 0; i < s.length; i++) a = ((a * 33) ^ s.charCodeAt(i)) >>> 0;
  return a.toString(36);
}

export default withArtDefaults(art);
