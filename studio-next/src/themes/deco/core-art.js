// Pure ES module: usable from Node and the browser.
// Midnight Deco: tokens and art for the core pieces, in the manner of 1920s Art Deco stationery:
// gold on midnight navy, symmetric and precise, every ornament built from thin gold lines.
// Four motifs, all drawn here as original paths:
//   fan       a quarter fan of rays in each stepped corner, and the fan-scale texture;
//   sunrise   a half sunburst on a stepped pedestal (motif, the emblem above the names);
//   sunburst  a ring of long and short rays around the initials (the monogram badge);
//   steps     the stepped corners of the deco card, echoed in the divider and the pedestal.
import { withArtDefaults } from "../../engine/core/makeCorePieces.js";
import { marginsFor } from "../../engine/core/layout.js";
import { fittedMetrics } from "../../engine/core/fontWidths.js";
import widths from "./widths.js";

const r = (n) => Math.round(n * 100) / 100;
// The radius (mm) of a corner fan: 0.095 of the card's short side, at most 14 mm (an A5 card).
// Every fan on a card is the same size, whatever corner size the piece asks for (art.cornerSize
// tells the layout how much room it takes).
const FAN_MAX = 14;
const fanRadius = (w, h) => Math.min(FAN_MAX, Math.min(w, h) * 0.095);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DEG = Math.PI / 180;

export const tokens = {
  palette: {
    paper: "#14213D",
    ink: "#F3E9D2",
    names: "#F3E9D2",
    accent: "#C9A54C",
    accent2: "#8C7A4B",
    muted: "#D9C48E",
    line: "#C9A54C",
    label: "#C9A54C",
  },
  fonts: {
    display: "Poiret One, Futura, sans-serif",
    serif: "Cormorant SC, Georgia, serif",
    sans: "Deco Sans, system-ui, sans-serif",
    script: "Italianno, cursive",
  },
  card: "deco",
  stocks: [
    { id: "midnight", label: "Midnight navy card", color: "#14213D", labelColor: "#C9A54C" },
    // the small script lines in a deeper gold: the accent is 3.55:1 on ivory, pale for thin Italianno
    { id: "ivory", label: "Ivory card (gold and navy ink)", color: "#F6F0E1", ink: "#14213D", names: "#14213D",
      accent: "#9A7A2E", accent2: "#C9A54C", muted: "#3E4A63", line: "#A8873A", labelColor: "#7D6224", scriptColor: "#806425" },
  ],
  // Poiret One (names, dates, numbers) and Italianno (titles, "&") have one weight each, so they are
  // never set bold. Cormorant SC has no italic: its small capitals carry the text upright.
  type: {
    kicker: { weight: 600, track: 0.3 },
    label: { weight: 600, track: 0.22 },
    names: { weight: 400, track: 0.09 },
    fullname: { font: "serif", weight: 600, track: 0.04 },
    amp: { weight: 400 },
    title: { weight: 400 },
    script: { weight: 400 },
    body: { italic: false, weight: 500 },
    detail: { weight: 600 },
    small: { italic: false, weight: 500 },
    date: { weight: 400, track: 0.06 },
    bigdate: { weight: 400, track: 0.1 },
    number: { font: "sans", weight: 300 },
    // Poiret One has no italic: the calendar's month stands upright
    calMonth: { italic: false, weight: 400 },
  },
  // Widths measured in Chromium from the theme's own font files, every character by style and
  // weight (widths.js, written by scripts/font-widths.mjs).
  metrics: fittedMetrics(widths),
  texture: { backs: 0.14, banner: 0.12 },
  emblem: 28,
};

const DISPLAY = tokens.fonts.display;

/* ---------- geometry ---------- */

const pt = (cx, cy, rr, deg) => [cx + rr * Math.cos(deg * DEG), cy + rr * Math.sin(deg * DEG)];
const P = (p) => `${r(p[0])} ${r(p[1])}`;
// An arc of radius rr about (cx, cy) from angle a0 to a1 (degrees, 0 = right, 90 = down).
function arc(cx, cy, rr, a0, a1) {
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M${P(pt(cx, cy, rr, a0))}A${r(rr)} ${r(rr)} 0 ${large} ${sweep} ${P(pt(cx, cy, rr, a1))}`;
}
// Rays about (cx, cy) from r0 out to r1 (every other one to rShort), n of them from a0 to a1.
function rays(cx, cy, r0, r1, a0, a1, n, rShort = r1) {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = n === 1 ? (a0 + a1) / 2 : a0 + ((a1 - a0) * i) / (n - 1);
    d += `M${P(pt(cx, cy, r0, a))}L${P(pt(cx, cy, i % 2 ? rShort : r1, a))}`;
  }
  return d;
}
const diamond = (cx, cy, k, fill) =>
  `<path d="M${r(cx)} ${r(cy - k / 2)}L${r(cx + k / 2)} ${r(cy)}L${r(cx)} ${r(cy + k / 2)}L${r(cx - k / 2)} ${r(cy)}Z" fill="${fill}"/>`;
// Gold hairlines on navy vanish on a home printer under about 0.12 mm: no line is drawn finer.
const HAIRLINE = 0.12;
const stroke = (d, color, sw, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${r(Math.max(HAIRLINE, sw))}"${extra}/>`;

/* ---------- fans ---------- */

// A fan about (cx, cy) opening between angles a0 and a1, radius R: a solid hub, an inner arc, rays
// out to an outer arc (every other ray shorter).
function fan(cx, cy, R, a0, a1, o, { n, sw = 0.22, hub = true } = {}) {
  const count = n || Math.max(5, Math.round((Math.abs(a1 - a0) / 90) * clamp(R * 0.9, 5, 11)) | 1);
  const r0 = R * 0.3;
  let s = stroke(arc(cx, cy, R, a0, a1) + arc(cx, cy, r0, a0, a1), o.accent, sw);
  s += stroke(rays(cx, cy, r0, R, a0, a1, count, R * 0.8), o.accent, sw * 0.8);
  if (hub) s += `<path d="M${r(cx)} ${r(cy)}L${P(pt(cx, cy, r0 * 0.55, a0))}${arc(cx, cy, r0 * 0.55, a0, a1).replace(/^M[^A]+/, "")}Z" fill="${o.accent}"/>`;
  return s;
}

/* ---------- the sunrise (motif) ---------- */

// A half sunburst on a stepped pedestal, size mm tall, centred on (cx, cy).
function sunrise(cx, cy, size, o) {
  const S = size;
  const X = (u) => r(cx + u * S);
  const Y = (v) => r(cy + v * S);
  const sw = clamp(S * 0.009, 0.16, 0.32);
  const py = cy + 0.16 * S; // the fan's pivot, on the pedestal's top line
  const R = 0.44 * S;
  let s = stroke(arc(cx, py, R, 180, 360) + arc(cx, py, R * 1.08, 180, 360) + arc(cx, py, R * 0.36, 180, 360), o.accent, sw);
  s += stroke(rays(cx, py, R * 0.36, R, 180, 360, 17, R * 0.78), o.accent, sw * 0.85);
  s += `<path d="${arc(cx, py, R * 0.22, 180, 360)}Z" fill="${o.accent}"/>`;
  // the finial above the fan
  s += diamond(cx, cy - 0.38 * S, 0.07 * S, o.accent);
  // the pedestal: a double base line, then two steps, each narrower
  let d = `M${X(-0.5)} ${Y(0.16)}H${X(0.5)}M${X(-0.5)} ${Y(0.19)}H${X(0.5)}`;
  d += `M${X(-0.36)} ${Y(0.19)}V${Y(0.27)}H${X(0.36)}V${Y(0.19)}M${X(-0.22)} ${Y(0.27)}V${Y(0.35)}H${X(0.22)}V${Y(0.27)}`;
  s += stroke(d, o.accent, sw);
  s += diamond(cx, cy + 0.42 * S, 0.06 * S, o.accent);
  return s;
}

/* ---------- the art ---------- */

const art = {
  // The fan-scale texture (one per stock, so a sheet's colours follow its stock).
  defs(o) {
    const R = 5;
    const T = 2 * R;
    let s = "";
    for (const [y, xs] of [[-R / 2, [R]], [0, [0, T]], [R / 2, [R]], [R, [0, T]], [1.5 * R, [R]]]) {
      for (const x of xs) {
        s += `<circle cx="${x}" cy="${y}" r="${R}" fill="${o.paper}" stroke="${o.accent}" stroke-width=".22"/>`;
        s += `<path d="${arc(x, y, R * 0.7, 180, 360)}${arc(x, y, R * 0.42, 180, 360)}${rays(x, y, R * 0.42, R * 0.7, 200, 340, 7)}" fill="none" stroke="${o.accent}" stroke-width=".16"/>`;
      }
    }
    return `<pattern id="deco-fans-${o.stock || "x"}" width="${T}" height="${R}" patternUnits="userSpaceOnUse">${s}</pattern>`;
  },

  // How far a corner fan reaches in from the trim: its pivot (the inner frame's outer step) plus its
  // radius. The layout keeps text out of this square instead of the size the piece asked for.
  cornerSize(w, h) {
    const { m } = marginsFor(w, h);
    const g = gapOf(m);
    const b = notchOf(w - 2 * (m + g), h - 2 * (m + g)) / 2;
    return m + g + b + fanRadius(w, h) + 0.8;
  },

  // A quarter fan springing from the inner frame's outer step, opening toward the centre. All fans
  // on a card are one size (fanRadius), whatever size the piece asks for. A fan belongs to the
  // frame: on a piece without one (o.framed false) or laid over a photo's corner (o.overPhoto) it
  // is left out.
  corner(w, h, size, which, o) {
    if (o.framed === false || o.overPhoto) return "";
    const { m } = marginsFor(w, h);
    const g = gapOf(m);
    const b = notchOf(w - 2 * (m + g), h - 2 * (m + g)) / 2;
    const right = which === "tr" || which === "br";
    const bottom = which === "bl" || which === "br";
    const X = (u) => (right ? w - u : u);
    const Y = (v) => (bottom ? h - v : v);
    // the pivot: the inner frame's outermost step
    const p = m + g + b;
    const R = fanRadius(w, h);
    if (R < 3) return diamond(X(p + 1.2), Y(p + 1.2), 1.2, o.accent);
    const a0 = right ? (bottom ? 180 : 90) : bottom ? 270 : 0;
    const sw = clamp(R * 0.018, 0.16, 0.24);
    const r0 = Math.max(b + 0.9, R * 0.34);
    const n = R >= 9 ? 11 : R >= 6 ? 7 : 5;
    const cx = X(p);
    const cy = Y(p);
    // a quarter pie on paper, its straight sides running on from the frame's step
    let out = `<path d="M${r(cx)} ${r(cy)}L${P(pt(cx, cy, R, a0))}${arc(cx, cy, R, a0, a0 + 90).replace(/^M[^A]+/, "")}Z" fill="${o.paper}"/>`;
    out += stroke(`M${P(pt(cx, cy, R, a0))}L${r(cx)} ${r(cy)}L${P(pt(cx, cy, R, a0 + 90))}` + arc(cx, cy, R, a0, a0 + 90) + arc(cx, cy, R - 0.9, a0, a0 + 90) + arc(cx, cy, r0, a0, a0 + 90), o.accent, sw);
    out += stroke(rays(cx, cy, r0, R - 0.9, a0 + 90 / (n + 1), a0 + 90 - 90 / (n + 1), n, r0 + (R - 0.9 - r0) * 0.7), o.accent, sw * 0.8);
    out += `<path d="M${r(cx)} ${r(cy)}L${P(pt(cx, cy, r0 * 0.6, a0))}${arc(cx, cy, r0 * 0.6, a0, a0 + 90).replace(/^M[^A]+/, "")}Z" fill="${o.accent}"/>`;
    return out;
  },

  // A gold line in the stepped deco shape with a finer line inside it, and a small half sunburst
  // rising from the middle of the top and bottom edges into the margin.
  frame(w, h, margin, o) {
    const g = gapOf(margin);
    const outer = o.shape(margin, margin, w - 2 * margin, h - 2 * margin);
    const inner = o.shape(margin + g, margin + g, w - 2 * (margin + g), h - 2 * (margin + g));
    let s = stroke(outer, o.line, clamp(margin * 0.04, 0.22, 0.34)) + stroke(inner, o.accent, 0.16);
    const rr = Math.min(margin - 2.6, 3.4);
    if (rr >= 1.6 && w >= 60) {
      for (const [yc, a0] of [[margin, 180], [h - margin, 0]]) {
        s += `<path d="${arc(w / 2, yc, rr + 0.3, a0, a0 + 180)}Z" fill="${o.paper}"/>`;
        s += stroke(arc(w / 2, yc, rr, a0, a0 + 180) + rays(w / 2, yc, rr * 0.42, rr, a0 + 18, a0 + 162, 7, rr * 0.8), o.accent, 0.18);
        s += `<path d="${arc(w / 2, yc, rr * 0.28, a0, a0 + 180)}Z" fill="${o.accent}"/>`;
      }
    }
    return s;
  },

  // A diamond at the centre with three lines to each side, the middle one longest, ending in a diamond.
  divider(cx, cy, half, o) {
    const k = 2.6;
    const a = k / 2 + 0.8;
    const e = Math.max(a + 3, half - 0.9);
    const b = Math.max(a + 1.5, a + (e - a) * 0.45);
    let d = "";
    for (const sx of [-1, 1]) {
      d += `M${r(cx + sx * a)} ${r(cy)}H${r(cx + sx * e)}`;
      d += `M${r(cx + sx * (a - 0.4))} ${r(cy - 0.75)}H${r(cx + sx * b)}M${r(cx + sx * (a - 0.4))} ${r(cy + 0.75)}H${r(cx + sx * b)}`;
    }
    let s = stroke(d, o.line, 0.2);
    s += `<path d="M${r(cx)} ${r(cy - k / 2)}L${r(cx + k / 2)} ${r(cy)}L${r(cx)} ${r(cy + k / 2)}L${r(cx - k / 2)} ${r(cy)}Z" fill="${o.paper}" stroke="${o.accent}" stroke-width=".22"/>`;
    s += diamond(cx, cy, 1, o.accent) + diamond(cx - e - 0.5, cy, 1, o.accent) + diamond(cx + e + 0.5, cy, 1, o.accent);
    return s;
  },

  // The sunrise in a size-square box; a small fan, then a diamond, as the box gets smaller.
  motif(cx, cy, size, o) {
    if (size >= 12) return sunrise(cx, cy, size, o);
    if (size >= 4) {
      const R = size * 0.46;
      return fan(cx, cy + size * 0.2, R, 180, 360, o, { n: 7, sw: clamp(size * 0.03, 0.14, 0.22) }) +
        stroke(`M${r(cx - R)} ${r(cy + size * 0.2)}H${r(cx + R)}`, o.accent, clamp(size * 0.03, 0.14, 0.22));
    }
    return diamond(cx, cy, size * 0.8, o.accent);
  },

  // The initials in a ring, inside a sunburst of long and short rays.
  monogram(cx, cy, size, initials, o) {
    const S = size;
    const sw = clamp(S * 0.009, 0.16, 0.32);
    const ring = S * 0.27;
    let s = stroke(rays(cx, cy, ring + S * 0.035, S * 0.48, -90, 270 - 360 / 48, 48, S * 0.4), o.accent, sw * 0.8);
    s += `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(ring)}" fill="${o.paper}" stroke="${o.accent}" stroke-width="${r(sw * 1.2)}"/>`;
    s += `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(ring - S * 0.025)}" fill="none" stroke="${o.accent}" stroke-width="${r(Math.max(HAIRLINE, sw * 0.6))}"/>`;
    const fs = r(S * 0.17);
    const base = r(cy + S * 0.06);
    const t = (x, ch) => `<text x="${r(x)}" y="${base}" text-anchor="middle" font-family="${DISPLAY}" font-size="${fs}" fill="${o.names}">${ch}</text>`;
    s += t(cx - S * 0.09, initials[0]) + t(cx + S * 0.09, initials[1]);
    s += diamond(cx, cy - S * 0.005, S * 0.03, o.accent);
    return s;
  },

  // The fan scales filling the rect, drawn smaller on small areas.
  pattern(x, y, w, h, opacity, o) {
    const k = clamp(Math.min(w, h) / 90, 0.45, 1.4);
    const fill = `url(#deco-fans-${o.stock || "x"})`;
    return `<g opacity="${r(Math.min(1, opacity) * 0.55)}" transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="${fill}"/></g>`;
  },

  // A gold line in the window's shape with a finer line inside, and a diamond at the middle of the
  // top and bottom edges.
  photoFrame(x, y, w, h, o) {
    const g = 1.6;
    let s = stroke(o.shape(x - g, y - g, w + 2 * g, h + 2 * g), o.line, 0.28) + stroke(o.shape(x - 0.5, y - 0.5, w + 1, h + 1), o.accent, 0.16);
    if (w >= 30) for (const yy of [y - g, y + h + g]) s += diamond(x + w / 2, yy, 2.4, o.paper) + diamond(x + w / 2, yy, 1.4, o.accent);
    return s;
  },
};

// The gap between the frame's two lines.
function gapOf(m) {
  return r(clamp(m * 0.2, 0.8, 1.6));
}
// The depth of a deco card's corner notch, as tokens.js draws it for a w x h box.
function notchOf(w, h) {
  return Math.max(2.5, Math.min(9, Math.min(w, h) * 0.08));
}

export default withArtDefaults(art);
