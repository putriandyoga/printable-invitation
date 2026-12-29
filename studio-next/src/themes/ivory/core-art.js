// Pure ES module: usable from Node and the browser.
// Ivory Script: tokens and art for the core pieces. Typographic minimalism, in the manner of fine
// engraved stationery: the luxury is in the type (high-contrast Bodoni Moda, Libre Caslon Text and
// Pinyon Script), the spacing and the proportion. The ornament is kept to hairlines:
//   frame     a hairline double frame (a firmer outer rule, a fine inner rule with scooped corners);
//   corner    a small diamond in the scoop of the inner rule, held by a second concentric scoop;
//   divider   a swelled rule (thin at the ends, full in the middle) broken by a small diamond;
//   wreath    the monogram badge and the emblem: two concentric hairline circles and a laurel of
//             thin strokes (the emblem holds a small ring and diamond, the badge the initials).
// Every drawing is an original path built here.
import { withArtDefaults } from "../../engine/core/makeCorePieces.js";
import { marginsFor } from "../../engine/core/layout.js";

const r = (n) => Math.round(n * 100) / 100;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DEG = Math.PI / 180;

// Libre Caslon Text's advances in em, by class: each key the width (rounded up) of the characters
// in its string. Measured with getComputedTextLength in Chromium, for the metrics below.
const CASLON = {
  roman: {
    "0.20": "`",
    "0.25": "'",
    "0.30": " ,.:;|‘’·",
    "0.35": "!()[]ijl{}í",
    "0.40": "\"/IJ\\ft",
    "0.45": "1?r",
    "0.50": "*-^s“”",
    "0.55": "7$+<>acgzáàçä",
    "0.60": "234569=evy~éè",
    "0.65": "08Sbdkopquxóúñüö",
    "0.70": "#FLPZ_hn",
    "0.75": "BERVY–É",
    "0.80": "ACKTU",
    "0.85": "&DGNOQX…",
    "0.90": "%@Hw",
    "1.00": "m",
    "1.05": "M",
    "1.10": "—",
    "1.15": "W",
  },
  italic: {
    "0.15": "`",
    "0.25": "'",
    "0.30": " /|‘’",
    "0.35": "!,.fijl·í",
    "0.40": "\":;IJ[]t",
    "0.45": "()*?s{}",
    "0.50": "17=er“”éè",
    "0.55": "5+-<>^cgkyz~ç",
    "0.60": "234689$S\\bdhopquxóúüö",
    "0.65": "0Fanváàñä",
    "0.70": "#BLPY",
    "0.75": "CEKRTVXZ_É",
    "0.80": "ADGOQU–…",
    "0.85": "HN",
    "0.90": "@mw",
    "0.95": "%&",
    "1.00": "M",
    "1.05": "W",
    "1.15": "—",
  },
  bold: {
    "0.25": "`",
    "0.30": " '|",
    "0.35": "!.‘’",
    "0.40": ",/:;ijl·í",
    "0.45": "\"()IJ[]ft{}",
    "0.50": "*+?s",
    "0.55": "1-<>r",
    "0.60": "57=\\^cgz~“”ç",
    "0.65": "2348$Seoyéèóö",
    "0.70": "69#FLPabdhknpquvxáàúñüä",
    "0.75": "0BEZÉ",
    "0.80": "ARTVY_",
    "0.85": "CKUX–",
    "0.90": "DGNOQ…",
    "0.95": "H",
    "1.00": "&",
    "1.05": "@mw",
    "1.10": "%M",
    "1.15": "—",
    "1.25": "W",
  },
};

// { width: "chars" } to the metrics' { char: width }
function byWidth(classes) {
  const out = {};
  for (const [w, chars] of Object.entries(classes)) for (const c of chars) out[c] = Number(w);
  return out;
}

export const tokens = {
  palette: {
    paper: "#FFFDF8",
    ink: "#1E1E1E",
    names: "#1E1E1E",
    accent: "#9C8B6E",
    accent2: "#D8D2C4",
    muted: "#5E574C",
    line: "#9C8B6E",
    label: "#6E6048",
    script: "#74664E",
  },
  fonts: {
    display: "Bodoni Moda, Didot, Georgia, serif",
    serif: "Libre Caslon Text, Georgia, serif",
    sans: "Inter, system-ui, sans-serif",
    script: "Pinyon Script, cursive",
  },
  card: "rect",
  stocks: [
    { id: "ivory", label: "Ivory card", color: "#FFFDF8", labelColor: "#6E6048", scriptColor: "#74664E" },
    { id: "ecru", label: "Ecru cotton card", color: "#F4EFE6", accent: "#8A7A5E", line: "#9C8B6E", labelColor: "#665941", scriptColor: "#6B5E47" },
    { id: "onyx", label: "Onyx card (ivory ink)", color: "#1E1E1E", ink: "#F3EEE4", names: "#F7F3EA",
      accent: "#B8A88A", accent2: "#7A6E5C", muted: "#D8CFBE", line: "#B8A88A", labelColor: "#C9B89A", scriptColor: "#C9B89A" },
  ],
  // Pinyon Script has one weight, so its roles are never set bold. Bodoni Moda carries the names
  // and dates at its regular weights, where its contrast is highest.
  type: {
    kicker: { weight: 500, track: 0.32 },
    label: { weight: 600, track: 0.24 },
    names: { weight: 400, track: 0.06 },
    fullname: { weight: 500, track: 0.01 },
    amp: { font: "display", italic: true, weight: 400, size: 9 },
    title: { weight: 400, lh: 1.3 },
    script: { weight: 400 },
    body: { weight: 400 },
    // the Islamic greeting a step under bold: firm, but no heavier than the card's light type
    greeting: { weight: 600 },
    detail: { weight: 500 },
    small: { weight: 400 },
    date: { weight: 500, track: 0.03 },
    bigdate: { weight: 400, track: 0.08 },
    number: { weight: 400 },
    // the calendar's numbers at the regular weight, the day itself a step bolder: an airy theme
    calDay: { weight: 400 },
    calMark: { weight: 600 },
  },
  // Measured from the font files on the long-name fixture and real labels, plus a margin.
  // Libre Caslon Text's italic runs narrower and its bold wider than its roman: one estimate for
  // all three had to be the bold's, which shrank the long italic lines (the banner's parents lines
  // printed at 3.1 mm instead of 3.6). Each style now lists every character of printable ASCII (and
  // the common accents, quotes and dashes) by its advance, measured in Chromium and rounded up to
  // the next 0.05 em above it (CASLON below; bold covers 600, 700 and bold italic). No line of
  // these characters is estimated narrower than it prints, and none more than about 0.05 em per
  // character wider. A character not listed takes the em, as wide as a wide lower-case letter.
  metrics: {
    display: { em: 0.56, caps: 0.79 },
    serif: {
      em: 0.7, caps: 0.78, glyphs: byWidth(CASLON.roman),
      italic: { em: 0.7, glyphs: byWidth(CASLON.italic) },
      bold: { em: 0.75, glyphs: byWidth(CASLON.bold) },
    },
    sans: { em: 0.57, caps: 0.72 },
    script: { em: 0.46, caps: 0.74 },
    title: { em: 0.57 },
  },
  emblem: 24,
  // the banner's corners are only the frame's hairline marks: the default 52 at the top left and
  // bottom right kept the title and the parents lines out of room they could use
  bannerCorners: { tl: 34, br: 34 },
};

const DISPLAY = tokens.fonts.display;

/* ---------- geometry ---------- */

const pt = (cx, cy, rr, deg) => [cx + rr * Math.cos(deg * DEG), cy + rr * Math.sin(deg * DEG)];
const P = (p) => `${r(p[0])} ${r(p[1])}`;
// The finest line a home printer holds (the badge's inner ring was 0.08 mm): no line is drawn finer.
const HAIRLINE = 0.12;
const hair = (sw) => r(Math.max(HAIRLINE, sw));
const stroke = (d, color, sw, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${hair(sw)}"${extra}/>`;
const diamond = (cx, cy, k, fill) =>
  `<path d="M${r(cx)} ${r(cy - k / 2)}L${r(cx + k / 2)} ${r(cy)}L${r(cx)} ${r(cy + k / 2)}L${r(cx - k / 2)} ${r(cy)}Z" fill="${fill}"/>`;
const dot = (cx, cy, rr, fill) => `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(rr)}" fill="${fill}"/>`;
const ring = (cx, cy, rr, color, sw) => `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(rr)}" fill="none" stroke="${color}" stroke-width="${hair(sw)}"/>`;
function arc(cx, cy, rr, a0, a1) {
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M${P(pt(cx, cy, rr, a0))}A${r(rr)} ${r(rr)} 0 ${large} ${sweep} ${P(pt(cx, cy, rr, a1))}`;
}

// The frame's two rules: where they sit and how far the inner rule's corners are scooped.
function rulesOf(w, h, margin) {
  const g = r(clamp(margin * 0.24, 0.9, 1.7));
  const scoop = r(clamp(Math.min(w, h) * 0.028, 1.6, 4.2));
  return { g, scoop, outer: clamp(margin * 0.05, 0.22, 0.36), inner: 0.13 };
}

// A rectangle whose corners are scooped inward by quarter circles of radius k.
function scooped(x, y, w, h, k) {
  const X = x + w;
  const Y = y + h;
  return `M${r(x + k)} ${r(y)}H${r(X - k)}A${k} ${k} 0 0 0 ${r(X)} ${r(y + k)}V${r(Y - k)}A${k} ${k} 0 0 0 ${r(X - k)} ${r(Y)}` +
    `H${r(x + k)}A${k} ${k} 0 0 0 ${r(x)} ${r(Y - k)}V${r(y + k)}A${k} ${k} 0 0 0 ${r(x + k)} ${r(y)}Z`;
}

// A swelled rule from x0 to x1 on y: a hairline at the ends, t mm thick in the middle.
function swell(x0, x1, y, t, fill) {
  const m = (x0 + x1) / 2;
  const q = (x1 - x0) * 0.22;
  return `<path d="M${r(x0)} ${r(y)}C${r(m - q)} ${r(y - t * 0.02)} ${r(m - q)} ${r(y - t / 2)} ${r(m)} ${r(y - t / 2)}` +
    `C${r(m + q)} ${r(y - t / 2)} ${r(m + q)} ${r(y - t * 0.02)} ${r(x1)} ${r(y)}` +
    `C${r(m + q)} ${r(y + t * 0.02)} ${r(m + q)} ${r(y + t / 2)} ${r(m)} ${r(y + t / 2)}` +
    `C${r(m - q)} ${r(y + t / 2)} ${r(m - q)} ${r(y + t * 0.02)} ${r(x0)} ${r(y)}Z" fill="${fill}"/>`;
}

// One laurel leaf as a thin stroke: a narrow lens from (x, y) along angle a, len long.
function leaf(x, y, a, len, wid, fill) {
  const [tx, ty] = pt(x, y, len, a);
  const [mx, my] = pt(x, y, len * 0.5, a);
  const [nx, ny] = [Math.cos((a + 90) * DEG) * wid, Math.sin((a + 90) * DEG) * wid];
  return `<path d="M${r(x)} ${r(y)}Q${r(mx + nx)} ${r(my + ny)} ${r(tx)} ${r(ty)}Q${r(mx - nx)} ${r(my - ny)} ${r(x)} ${r(y)}Z" fill="${fill}"/>`;
}

// A laurel of thin strokes along a circle of radius R about (cx, cy): two branches rising from the
// bottom, n leaves each, open at the top by `gap` degrees.
function laurel(cx, cy, R, o, { n = 9, gap = 70, len = 0.2, sw = 0.16 } = {}) {
  let s = "";
  const span = 180 - gap / 2; // degrees from the bottom to each branch's tip
  for (const side of [-1, 1]) {
    // the stem: an arc from the bottom to the tip
    s += stroke(arc(cx, cy, R, 90, 90 - side * span), o.accent, sw);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.7) / (n + 0.2);
      const ang = 90 - side * span * t;
      const [x, y] = pt(cx, cy, R, ang);
      const L = R * len * (1 - 0.35 * t);
      const tang = ang - side * 90; // along the stem, toward the tip
      s += leaf(x, y, tang - 32, L, L * 0.16, o.accent) + leaf(x, y, tang + 32, L * 0.92, L * 0.15, o.accent);
    }
    // a single leaf finishing the tip, along the stem
    const tip = 90 - side * span;
    const [x, y] = pt(cx, cy, R, tip);
    s += leaf(x, y, tip - side * 90 - side * 8, R * len * 0.62, R * len * 0.1, o.accent);
  }
  // a small diamond where the two stems meet
  const [bx, by] = pt(cx, cy, R, 90);
  return s + diamond(bx, by, clamp(R * 0.12, 0.7, 1.8), o.accent);
}

// A frame corner's ornament: the second scoop, concentric with the inner rule's, and the small
// diamond in the scoop. margin: where the frame's outer rule sits.
function cornerMark(w, h, margin, which, o) {
  const { g, scoop: k, inner } = rulesOf(w, h, margin);
  const p = margin + g;
  const R2 = k + clamp(k * 0.45, 0.9, 1.6);
  const right = which === "tr" || which === "br";
  const bottom = which === "bl" || which === "br";
  const X = (u) => r(right ? w - u : u);
  const Y = (v) => r(bottom ? h - v : v);
  const sweep = right !== bottom ? 1 : 0;
  const d = (k * 0.5) / Math.SQRT2;
  return stroke(`M${X(p)} ${Y(p + R2)}A${r(R2)} ${r(R2)} 0 0 ${sweep} ${X(p + R2)} ${Y(p)}`, o.line, inner) +
    diamond(Number(X(p + d)), Number(Y(p + d)), clamp(k * 0.36, 0.8, 1.4), o.accent);
}

/* ---------- the art ---------- */

const art = {
  // A fine lattice of small diamonds, for the favor tag's back.
  defs(o) {
    const T = 4;
    const s = diamond(0, 0, 0.55, o.accent) + diamond(T, 0, 0.55, o.accent) + diamond(0, T, 0.55, o.accent) + diamond(T, T, 0.55, o.accent) + dot(T / 2, T / 2, 0.14, o.accent);
    return `<pattern id="ivory-lattice-${o.stock || "x"}" width="${T}" height="${T}" patternUnits="userSpaceOnUse">${s}</pattern>`;
  },

  // The ornament in the frame's corner: a second scoop concentric with the inner rule's and a small
  // diamond in the scoop. The frame draws it in all four corners (cornerMark).
  // corner() draws the rules' ends too, but only on a face without its frame (the photo
  // invitation's paper band), where it has to stand alone; over the frame it adds nothing, since
  // rule ends laid over the frame's own lines print darker there.
  corner(w, h, size, which, o) {
    if (o.framed !== false) return "";
    const { m } = marginsFor(w, h);
    const { g, scoop: k, outer, inner } = rulesOf(w, h, m);
    const p = m + g;
    const R2 = k + clamp(k * 0.45, 0.9, 1.6);
    // the arms run on along the rules, but never past the corner's square
    const arm = Math.min(clamp(size * 0.45, 6, 14), size - p - 0.5);
    if (arm < R2 + 1) return "";
    const right = which === "tr" || which === "br";
    const bottom = which === "bl" || which === "br";
    const X = (u) => r(right ? w - u : u);
    const Y = (v) => r(bottom ? h - v : v);
    const sweep = right !== bottom ? 1 : 0;
    let s = stroke(`M${X(m)} ${Y(p + arm)}V${Y(m)}H${X(p + arm)}`, o.line, outer);
    s += stroke(`M${X(p)} ${Y(p + arm)}V${Y(p + k)}A${k} ${k} 0 0 ${sweep} ${X(p + k)} ${Y(p)}H${X(p + arm)}`, o.line, inner);
    return s + cornerMark(w, h, m, which, o);
  },

  // A firmer outer rule, square as the trim, and a fine inner rule with scooped corners, each
  // corner holding its second scoop and diamond.
  frame(w, h, margin, o) {
    const { g, scoop, outer, inner } = rulesOf(w, h, margin);
    let s = stroke(`M${r(margin)} ${r(margin)}H${r(w - margin)}V${r(h - margin)}H${r(margin)}Z`, o.line, outer);
    s += stroke(scooped(margin + g, margin + g, w - 2 * (margin + g), h - 2 * (margin + g), scoop), o.line, inner);
    for (const which of ["tl", "tr", "bl", "br"]) s += cornerMark(w, h, margin, which, o);
    return s;
  },

  // A swelled rule on each side of a small open diamond.
  divider(cx, cy, half, o) {
    const k = clamp(half * 0.09, 1.3, 2.2);
    const a = k / 2 + 1;
    const t = clamp(half * 0.03, 0.32, 0.6);
    let s = swell(cx - half, cx - a, cy, t, o.accent) + swell(cx + a, cx + half, cy, t, o.accent);
    s += `<path d="M${r(cx)} ${r(cy - k / 2)}L${r(cx + k / 2)} ${r(cy)}L${r(cx)} ${r(cy + k / 2)}L${r(cx - k / 2)} ${r(cy)}Z" fill="none" stroke="${o.accent}" stroke-width=".16"/>`;
    s += diamond(cx, cy, k * 0.36, o.accent);
    return s;
  },

  // The wreath above the names; a diamond in a hairline ring, then a diamond, as the box gets smaller.
  motif(cx, cy, size, o) {
    const S = size;
    if (S >= 12) {
      const sw = clamp(S * 0.006, 0.12, 0.2);
      let s = ring(cx, cy, S * 0.47, o.line, sw) + ring(cx, cy, S * 0.43, o.line, sw * 0.8);
      s += laurel(cx, cy, S * 0.34, o, { n: 8, gap: 80, len: 0.42, sw: sw * 0.9 });
      s += ring(cx, cy, S * 0.11, o.line, sw * 0.8) + diamond(cx, cy, S * 0.08, o.accent);
      return s;
    }
    if (S >= 5) return ring(cx, cy, S * 0.42, o.line, 0.14) + diamond(cx, cy, S * 0.26, o.accent);
    return diamond(cx, cy, S * 0.46, o.accent);
  },

  // The initials inside a laurel of thin strokes, within two concentric hairline circles.
  monogram(cx, cy, size, initials, o) {
    const S = size;
    const sw = clamp(S * 0.006, 0.12, 0.2);
    let s = ring(cx, cy, S * 0.48, o.line, sw) + ring(cx, cy, S * 0.445, o.line, sw * 0.7);
    s += laurel(cx, cy, S * 0.36, o, { n: 8, gap: 110, len: 0.3, sw: sw * 0.9 });
    const fs = r(S * 0.2);
    const base = r(cy + S * 0.07);
    const t = (x, ch) => `<text x="${r(x)}" y="${base}" text-anchor="middle" font-family="${DISPLAY}" font-size="${fs}" fill="${o.names}">${ch}</text>`;
    s += t(cx - S * 0.11, initials[0]) + t(cx + S * 0.11, initials[1]);
    s += diamond(cx, cy, S * 0.03, o.accent);
    return s;
  },

  // The diamond lattice filling the rect, drawn smaller on small areas.
  pattern(x, y, w, h, opacity, o) {
    const k = clamp(Math.min(w, h) / 90, 0.45, 1.4);
    const fill = `url(#ivory-lattice-${o.stock || "x"})`;
    return `<g opacity="${r(Math.min(1, opacity) * 0.5)}" transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="${fill}"/></g>`;
  },

  // A hairline a little outside the window, in the window's own shape.
  photoFrame(x, y, w, h, o) {
    const g = 1.4;
    return stroke(o.shape(x - g, y - g, w + 2 * g, h + 2 * g), o.line, 0.16);
  },
};

export default withArtDefaults(art);
