// Pure ES module: usable from Node and the browser.
// Sunflower's tokens and art for the core pieces (save the date, thank-you cards, table numbers,
// menu, favor tags...), drawn with the same flowers, frame and type as the bespoke pieces:
// art.js (the keepsake set's flowers, frame lines, ornament, ring and monogram) and flora.js (the
// sunflower symbol's divider dots). Nothing here changes the bespoke pieces.
import { K, buildDefs, bouquet, frameLines, orn, use, ring, monogram as artMonogram, bfly, star, heart, r } from "./art.js";
import { divider as floraDivider } from "./flora.js";
import { fittedMetrics } from "../../engine/core/fontWidths.js";
import widths from "./widths.js";

export const tokens = {
  palette: {
    paper: K.paper,
    ink: K.ink,
    names: K.brown,
    accent: K.honey,
    accent2: K.sage,
    muted: K.olive,
    line: K.sage,
  },
  fonts: {
    display: "Playfair Display, Georgia, serif",
    serif: "Cormorant Garamond, Georgia, serif",
    sans: "DM Sans, system-ui, sans-serif",
    script: "Dancing Script, cursive",
  },
  card: "rect",
  stocks: [
    // honey is 2.25:1 on white: labels, small script lines and (by the 3:1 rule) the large titles
    // take a deeper honey of the same hue (4.84:1)
    { id: "ivory", label: "White card", color: "#FFFFFF", labelColor: "#946A1C", scriptColor: "#946A1C" },
    { id: "mahogany", label: "Mahogany card", color: K.mah, ink: K.cream, names: K.cream, accent: K.honey, accent2: K.sage, muted: "#E8CF95", line: K.honey },
  ],
  // the invitation's type: Playfair names, DM Sans tracked labels, Cormorant italic text, Dancing Script words
  type: {
    kicker: { track: 0.2 },
    names: { weight: 500, track: 0.04 },
    // the "&" between the names follows the titles' colour, so on the white card it is the same
    // deeper honey as "Save the Date" beside it (the mahogany card keeps its bright honey)
    amp: { color: "heading" },
  },
  // Widths measured in Chromium from the theme's own font files, every character by style and
  // weight (widths.js, written by scripts/font-widths.mjs).
  metrics: fittedMetrics(widths),
};

// The flat bouquets sit a little in from the trim, as on the keepsake cards.
const inset = (size) => r(Math.max(2, Math.min(3.5, size * 0.1)));

const art = {
  defs() {
    return buildDefs();
  },
  // One corner bouquet filling the size x size square at that corner (three leaves, three
  // sunflowers, two daisies).
  corner(w, h, size, which) {
    const m = inset(size);
    const x = which === "tr" || which === "br" ? w - m : m;
    const y = which === "bl" || which === "br" ? h - m : m;
    return bouquet(x, y, r(size - m), which);
  },
  // The invitation's frame: a thin sage line and a dashed gold line just inside it (gold and cream
  // on mahogany), following the card shape.
  frame(w, h, margin, o) {
    const g = r(Math.max(1.2, margin * 0.3));
    return frameLines(o.shape(margin, margin, w - 2 * margin, h - 2 * margin), o.shape(margin + g, margin + g, w - 2 * (margin + g), h - 2 * (margin + g)), o.dark);
  },
  // Dashed gold rules either side of a small sunflower; on a wide divider flora's sage end dots.
  divider(cx, cy, half) {
    if (half >= 26) return floraDivider(r(cx), r(cy), r(half - 4));
    return orn(cx, cy, half, { ms: Math.min(5.2, Math.max(3.6, half * 0.3)) });
  },
  motif(cx, cy, size) {
    return use("sf", cx, cy, size);
  },
  // The back cover seal: sage ring, dashed gold ring, a sunflower on top, the initials inside.
  monogram(cx, cy, size, initials, o) {
    const R = size / 2;
    const flower = r(Math.max(4, R * 0.36));
    return ring(cx, cy + flower * 0.12, R - flower * 0.3, { dark: o.dark, bg: o.paper, flower }) +
      artMonogram(cx, cy + flower * 0.08, r(R * 0.5), initials, { c: o.names, amp: o.accent });
  },
  // The envelope liner: scattered flat sunflowers, leaves and daisies on cream, drawn smaller on
  // small areas (the liner tile is sized for an envelope; a 50 mm tag gets it at about 0.4x).
  pattern(x, y, w, h, opacity) {
    const k = Math.min(1, Math.max(0.4, Math.min(w, h) / 120));
    if (k === 1) return `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="url(#liner)" opacity="${opacity}"/>`;
    return `<g transform="translate(${r(x)} ${r(y)}) scale(${r(k)})"><rect width="${r(w / k)}" height="${r(h / k)}" fill="url(#liner)" opacity="${opacity}"/></g>`;
  },
  // A polaroid-like double line around a photo with a small sunflower on its top edge.
  photoFrame(x, y, w, h, o) {
    const g = 1.6;
    return frameLines(o.shape(x - g, y - g, w + 2 * g, h + 2 * g), o.shape(x, y, w, h), o.dark);
  },
  // Small accents scattered as on the invitation: a butterfly, a star, a heart.
  accent(cx, cy, size, i, o) {
    const k = i % 3;
    if (k === 0) return bfly(cx, cy, size * 1.25, i % 2 ? -14 : 14, o.dark ? K.peach : undefined);
    if (k === 1) return star(cx, cy, size * 0.62);
    return heart(cx, cy, size * 0.7);
  },
};

export default art;
