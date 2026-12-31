// Pure ES module: usable from Node and the browser.
// Width tables measured from a theme's own font files, and the estimates made from them.
// `bun scripts/font-widths.mjs <id>` measures each font role's characters in Chromium and writes
// src/themes/<id>/widths.js; the theme's tokens take `metrics: fittedMetrics(widths)`.
//
// A widths file: { [fontRole]: { family, roman, italic?, bold?, boldItalic? } }, each style
// { weights, em, caps, tnum, widths: { "0.55": "acg", ... } }. Every character in a class string
// has that advance in em or less (measured at each weight in `weights`, at print sizes from 2.4 to
// 44 mm, with the font's own figures and with lining figures, and as the most it adds to a line
// after any other measured character, a script's join or a kerning pair, at 4 and 18 mm; then
// rounded up to the next STEP; for a style whose lines still print wider than their letters, with
// an even allowance per character added first).
// em: the width a character not listed takes in mixed-case text (the widest lower-case letter but
// m and w); caps: the same for capitals text (the widest capital but M and W); tnum: the width of
// a tabular figure (font-variant-numeric: tabular-nums), which can be wider than the others;
// capsWidths: capitals text's own widths where they differ, and capsJoin: what two capitals side
// by side add in mixed case (fitText.js emFor); left and right: the characters whose ink reaches
// past the start or the end of their advance (an italic B, a swashed M), by how far, rounded up to
// 0.01 em. A line's estimate adds the most ink any character near each end reaches past it
// (fitText.js overhangOf).

// The characters measured: printable ASCII, every Latin-1 Supplement and Latin Extended-A letter
// (Indonesian, Dutch, Turkish, Polish, French, Spanish and transliterated Arabic names), the
// Romanian comma letters, then the quotes, dashes and dots. A character not measured is estimated
// at the widest the style has (max), never at an average.
export const MEASURED = (() => {
  let s = "";
  for (let c = 32; c < 127; c++) s += String.fromCharCode(c);
  for (let c = 0xc0; c <= 0x17f; c++) if (c !== 0xd7 && c !== 0xf7) s += String.fromCharCode(c);
  return s + "ȘșȚț—–…‘’“”·•";
})();

// Widths are rounded up to this step (em).
export const STEP = 0.01;

// The width styles the estimates tell apart: bold (600 and up) and bold italic, italic, roman.
export const STYLE_CLASSES = ["roman", "italic", "bold", "boldItalic"];
export function styleClass(italic, weight) {
  if (Number(weight) >= 600) return italic ? "boldItalic" : "bold";
  return italic ? "italic" : "roman";
}

// { width: "chars" } to { char: width }
export function byWidth(classes) {
  const out = {};
  for (const [w, chars] of Object.entries(classes || {})) for (const c of Array.from(chars)) out[c] = Number(w);
  return out;
}

const metricOfStyle = (s) => ({
  em: s.em, caps: s.caps, ...(s.tnum ? { tnum: s.tnum } : {}), glyphs: byWidth(s.widths),
  // always set when the file has them, so an italic or a bold never takes its roman's
  ...(s.capsWidths ? { capsGlyphs: byWidth(s.capsWidths), capsJoin: s.capsJoin || 0 } : {}),
  max: Math.max(s.em, s.caps, ...Object.keys(s.widths || {}).map(Number), ...Object.keys(s.capsWidths || {}).map(Number)),
  ...(s.left && Object.keys(s.left).length ? { left: byWidth(s.left) } : {}),
  ...(s.right && Object.keys(s.right).length ? { right: byWidth(s.right) } : {}),
});

/** A widths file as tokens.metrics: { [role]: { em, caps, glyphs, italic?, bold?, boldItalic? } }. */
export function fittedMetrics(widths) {
  const out = {};
  for (const [role, w] of Object.entries(widths || {})) {
    if (!w || !w.roman) continue;
    const m = metricOfStyle(w.roman);
    if (w.italic) m.italic = metricOfStyle(w.italic);
    if (w.bold) m.bold = metricOfStyle(w.bold);
    if (w.boldItalic) m.boldItalic = metricOfStyle(w.boldItalic);
    out[role] = m;
  }
  return out;
}

const unquote = (s) => String(s || "").trim().replace(/^["']|["']$/g, "");
/** The family a CSS font-family value names first ("Cinzel, Georgia, serif" -> Cinzel). */
export const familyOf = (stack) => unquote(String(stack || "").split(",")[0]);

const unesc = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const attrOf = (a, k) => {
  const m = new RegExp(`(?:^|\\s)${k}="([^"]*)"`).exec(a);
  return m ? m[1] : undefined;
};

/**
 * The text styles an svg prints: one entry per <text> or <tspan> with a font-family, as
 * { family, weight, italic, nums, opsz, size, ls, text } (text: the element's own words when it has no
 * child elements, else ""). nums: its font-variant-numeric, or "". opsz: true when its optical size
 * is set to its size in points.
 */
export function textStyles(svg) {
  const out = [];
  for (const m of String(svg).matchAll(/<(text|tspan)\s([^>]*)>([^<]*)(<\/\1>)?/g)) {
    const st = styleOfAttrs(m[2]);
    if (st) out.push({ ...st, text: m[4] ? unesc(m[3]) : "" });
  }
  return out;
}

function styleOfAttrs(a) {
  const fam = attrOf(a, "font-family");
  if (!fam) return null;
  const nums = /font-variant-numeric:\s*([^";]+)/.exec(a);
  return {
    family: familyOf(unesc(fam)),
    weight: Number(attrOf(a, "font-weight") || 400),
    italic: attrOf(a, "font-style") === "italic",
    nums: nums ? nums[1].trim() : "",
    // set to the printed size in points (layout.js opszOf), not left to the browser
    ...(/font-variation-settings:\s*'opsz'/.test(a) ? { opsz: true } : {}),
    size: Number(attrOf(a, "font-size") || 0),
    ls: Number(attrOf(a, "letter-spacing") || 0),
  };
}

/**
 * The lines an svg prints in more than one style: each <text> with <tspan> children (the couple's
 * one-row "Putri & Yoga", its "&" in the script), as { markup, runs: [{ ...style, text, own }] }:
 * the runs in order, own when the text is the <text>'s own (not a tspan's). Whitespace collapses
 * as the svg prints it.
 */
export function textRuns(svg) {
  const out = [];
  for (const m of String(svg).matchAll(/<text\s([^>]*)>((?:(?!<\/text>)[\s\S])*)<\/text>/g)) {
    if (!m[2].includes("<tspan")) continue;
    const outer = styleOfAttrs(m[1]);
    if (!outer) continue;
    const runs = [];
    let last = 0;
    for (const t of m[2].matchAll(/<tspan\s([^>]*)>([^<]*)<\/tspan>/g)) {
      if (t.index > last) runs.push({ ...outer, text: unesc(m[2].slice(last, t.index)), own: true });
      runs.push({ ...outer, ...(styleOfAttrs(t[1]) || {}), text: unesc(t[2]), own: false });
      last = t.index + t[0].length;
    }
    if (last < m[2].length) runs.push({ ...outer, text: unesc(m[2].slice(last)), own: true });
    out.push({ markup: m[0], runs });
  }
  return out;
}

/**
 * The font roles of a theme's tokens.fonts by family (title shares the script's unless set).
 * @param {Record<string, string>} fonts
 * @returns {Record<string, string[]>}
 */
export function rolesByFamily(fonts) {
  /** @type {Record<string, string[]>} */
  const out = {};
  for (const [role, stack] of Object.entries(fonts || {})) {
    const f = familyOf(stack);
    if (role === "title" && f === familyOf(fonts.script)) continue;
    (out[f] ||= []).push(role);
  }
  return out;
}
