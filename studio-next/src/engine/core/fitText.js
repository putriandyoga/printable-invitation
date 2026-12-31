// Pure ES module: usable from Node and the browser.
// Text sizing without measuring: an SVG page has no fit() pass, so long names and venues shrink
// or wrap by an estimate from their character count. fitSize and sz are copied from
// src/themes/sunflower/pieces/keepsake-props.js; fitText, fitLines and textWidth build on them.
// All sizes are in mm. `em` is a wide average glyph width of the font, as a share of its size.

const r2 = (n) => Math.round(n * 100) / 100;

// Average advance widths (em) of mixed-case and capital text, measured in Chromium on the Sunflower
// fonts with names, venues and dates, then rounded up so the estimate errs on the wide side.
// A theme with wider fonts sets tokens.metrics, e.g. { display: { em: 0.62, caps: 0.8 } }.
export const EM = {
  display: { em: 0.56, caps: 0.68 },
  serif: { em: 0.49, caps: 0.67 },
  sans: { em: 0.58, caps: 0.7 },
  script: { em: 0.47, caps: 0.62 },
};
// No text prints under 7 pt (2.47 mm) unless it can't fit any other way.
export const MIN_SIZE = 2.5;
// A title (o.title in fitLines: the title role, or any role marked heading) shrinks to as little as
// this share of its size, never under MIN_SIZE, to stay on one line before it wraps.
export const TITLE_FLOOR = 0.75;
// Other text that may wrap stays on one line down to this share of its size (fitLines), and in a
// stack short of room down to TIGHT_LINE_FLOOR (layout.js face.stack): wrapping makes it taller.
export const LINE_FLOOR = 0.95;
export const TIGHT_LINE_FLOOR = 0.86;

// Copied from keepsake-props.js: the size (<= base) at which text fits maxW, with letter spacing ls.
export function fitSize(text, base, maxW, ls = 0, em = 0.62) {
  const n = Array.from(String(text == null ? "" : text)).length;
  if (!n || n * (base * em + ls) <= maxW) return base;
  return r2(Math.max(0.5, (maxW / n - ls) / em));
}
export const sz = (text, base, maxW, ls) => ' font-size="' + fitSize(text, base, maxW, ls) + '"';

// A font role with no estimate of its own takes its parent's: the title font (fonts.title, which
// defaults to fonts.script) is estimated as the script, theme metrics included, unless
// tokens.metrics.title says otherwise.
export const FONT_PARENT = { title: "script" };

// The metrics of a font role: the defaults, then its parent's theme metrics, then its own. A role
// may give its italic, its bold (weight 600 and up) and its bold italic their own { em, caps,
// glyphs } as `italic`, `bold` and `boldItalic`: a style's text is then estimated by those (a bold
// italic without its own by the bold, else the italic), so a narrow italic is not held to the
// width a bold line needs. style: { italic, weight } of the text.
function metricOf(font = "serif", metrics, style) {
  const own = (metrics && metrics[font]) || {};
  const parent = FONT_PARENT[font];
  const base = parent ? { ...EM[parent], ...((metrics && metrics[parent]) || {}) } : EM[font] || EM.serif;
  let m = { ...base, ...own };
  const bold = style && Number(style.weight) >= 600;
  if (style && style.italic && m.italic) m = { ...m, ...m.italic };
  if (bold && style.italic && m.boldItalic) m = { ...m, ...m.boldItalic };
  else if (bold && m.bold) m = { ...m, ...m.bold };
  return m;
}

// The em of a font role (display | serif | sans | script | title), for mixed case or capitals.
export function emOf(font = "serif", caps = false, metrics, style) {
  const m = metricOf(font, metrics, style);
  return caps ? m.caps : m.em;
}

// The average em of a given text in a font role. A role may list the widths of single glyphs
// (metrics.<role>.glyphs, e.g. { M: 0.96 } for a wide capital; a theme's measured widths list every
// character, see fontWidths.js), so a short word like "Menu" is not underestimated while long lines
// keep the average. Characters not listed take the role's max when it has one (a measured role:
// the widest it has, so an accent nobody measured is never underestimated), else its em, or its
// caps em in capitals text.
// Capitals text (caps, or a text with capitals and no small letter) takes capsGlyphs over glyphs
// where the role has them: a capital beside a capital joins or kerns otherwise than beside a small
// letter. In mixed case, each two capitals side by side ("IJsselmeer", "Ayu, MBA") add capsJoin.
// A role without glyphs gives emOf exactly.
export function emFor(text, font = "serif", caps = false, metrics, style) {
  const m = metricOf(font, metrics, style);
  const em = caps ? m.caps : m.em;
  if (!m.glyphs) return em;
  const chars = Array.from(String(text == null ? "" : text));
  if (!chars.length) return em;
  // tabular figures (font-variant-numeric: tabular-nums) are all one width, m.tnum when measured
  const tnum = style && /tabular/.test(String(style.nums || "")) && typeof m.tnum === "number" ? m.tnum : 0;
  const other = typeof m.max === "number" ? Math.max(m.max, em) : em;
  const capsText = caps || isCapsText(chars);
  const own = capsText && m.capsGlyphs ? m.capsGlyphs : null;
  let sum = 0;
  for (const ch of chars) {
    if (tnum && ch >= "0" && ch <= "9") sum += tnum;
    else if (own && typeof own[ch] === "number") sum += own[ch];
    else sum += typeof m.glyphs[ch] === "number" ? m.glyphs[ch] : other;
  }
  if (!capsText && m.capsJoin) {
    for (let i = 1; i < chars.length; i++) if (UPPER.test(chars[i - 1]) && UPPER.test(chars[i])) sum += m.capsJoin;
  }
  return sum / chars.length;
}

const UPPER = /\p{Lu}/u;
const LOWER = /\p{Ll}/u;
/** A text with capitals and no small letter: set in capitals. */
export function isCapsText(text) {
  const chars = Array.isArray(text) ? text : Array.from(String(text == null ? "" : text));
  return chars.some((c) => UPPER.test(c)) && !chars.some((c) => LOWER.test(c));
}

// The marks that close a word or a line (scripts/font-widths.mjs measures them after a letter).
export const CLOSING = new Set(".,'’-):;!?”\"…/&");

const len = (s) => Array.from(String(s == null ? "" : s)).length;

// How far a line's ink reaches past its advance, in em, at each end: a role's measured
// metrics.<role>.left and .right list how far a character's ink reaches out of its cell (an
// italic's or a swash's stroke). At the end, the last character's right overhang, or one before it
// less the widths after it, if that reaches further: a K's leg past the full stop of "Siti K.", a
// swash Ź past the i of "Źi". The start likewise, with left overhangs. 0 for a role without them.
// The widths subtracted are the ones emFor adds up: capsGlyphs first in capitals text.
export function overhangOf(text, font = "serif", metrics, style, caps = false) {
  const m = metricOf(font, metrics, style);
  if (!m.left && !m.right) return 0;
  const chars = Array.from(String(text == null ? "" : text));
  if (!chars.length) return 0;
  const other = typeof m.max === "number" ? Math.max(m.max, m.em) : m.em;
  const own = (caps || isCapsText(chars)) && m.capsGlyphs ? m.capsGlyphs : null;
  const width = (c) =>
    own && typeof own[c] === "number" ? own[c] : m.glyphs && typeof m.glyphs[c] === "number" ? m.glyphs[c] : other;
  const reach = (side, order) => {
    const table = m[side];
    if (!table) return 0;
    const most = widest(table);
    let r = 0;
    let between = 0;
    for (const c of order) {
      if (between >= most) break;
      r = Math.max(r, (table[c] || 0) - between);
      between += width(c);
    }
    return r;
  };
  return reach("left", chars) + reach("right", chars.slice().reverse());
}

const widestOf = new WeakMap();
// the largest overhang a table lists
function widest(table) {
  let w = widestOf.get(table);
  if (w === undefined) {
    w = Math.max(0, ...Object.values(table));
    widestOf.set(table, w);
  }
  return w;
}

// The style a width estimate is for (metricOf): o.italic, o.weight and o.nums (font-variant-numeric).
const styleOfO = (o) => (o.italic || o.weight || o.nums ? { italic: !!o.italic, weight: o.weight, nums: o.nums } : undefined);

// Estimated width in mm. o: size, font, caps, track (letter spacing in em), ls (in mm), em, metrics,
// italic, weight and nums (the style, for a role's italic and bold metrics and tabular figures).
// The letter spacing counts after every letter, the last one too: Chromium draws it there, and
// centres the line with it. The ink that reaches past the advance at the ends counts too.
export function textWidth(text, o = {}) {
  const n = len(text);
  if (!n) return 0;
  const size = o.size || 3.5;
  const em = o.em || emFor(text, o.font, o.caps, o.metrics, styleOfO(o));
  const ls = (o.ls || 0) + (o.track || 0) * size;
  const oh = o.em ? 0 : overhangOf(text, o.font, o.metrics, styleOfO(o), o.caps);
  return n * size * em + n * ls + size * oh;
}

/**
 * The size at which one line of text fits maxW: `size` when it fits, else smaller, but not under
 * `min` (default 7 pt) unless `force` is set. Letter spacing in em (`track`) shrinks with the size.
 * @param {string} text
 * @param {number} maxW
 * @param {{ size: number, min?: number, font?: string, caps?: boolean, track?: number, ls?: number, em?: number, metrics?: any, italic?: boolean, weight?: number, force?: boolean }} o
 */
export function fitText(text, maxW, o) {
  const size = o.size || 3.5;
  const w = textWidth(text, { ...o, size });
  if (w <= maxW) return size;
  const n = len(text);
  const em = o.em || emFor(text, o.font, o.caps, o.metrics, styleOfO(o));
  const oh = o.em ? 0 : overhangOf(text, o.font, o.metrics, styleOfO(o), o.caps);
  // n*s*em + n*(s*track + ls) + s*oh <= maxW
  const s = (maxW - n * (o.ls || 0)) / (n * em + n * (o.track || 0) + oh);
  const fit = Math.floor(Math.max(0.5, s) * 100) / 100;
  const min = o.min == null ? MIN_SIZE : o.min;
  return o.force ? fit : Math.max(Math.min(min, size), fit);
}

// Words for line breaking: a lone separator ("·", "|", "-", "&"...) stays with the word before it,
// so no line starts with one; a dot or bar left at the end of a line is dropped.
const SEP = /^[·•|\-–—&/]+$/;
function wordsOf(text) {
  const out = [];
  for (const w of String(text).split(/\s+/).filter(Boolean)) {
    if (SEP.test(w) && out.length) out[out.length - 1] += " " + w;
    else out.push(w);
  }
  return out;
}
const tidy = (line) => line.replace(/\s+[·•|]$/, "");

// Splits text into two lines of about the same length, at a space.
export function split2(s) {
  const words = wordsOf(s);
  if (words.length < 2) return [String(s)];
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const d = Math.abs(len(a) - len(b));
    if (!best || d < best[0]) best = [d, a, b];
  }
  return [tidy(best[1]), best[2]];
}

// Greedy wrap at spaces so every line fits maxW at the given size (a single long word stays whole).
export function wrap(text, maxW, o) {
  const words = wordsOf(text);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (!cur || textWidth(next, o) <= maxW) cur = next;
    else {
      lines.push(tidy(cur));
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// Splits text into n lines of about the same width (for a block that must stay within n lines).
export function balance(text, n) {
  const words = wordsOf(text);
  if (n <= 1 || words.length <= 1) return [words.join(" ")];
  if (n === 2) return split2(words.join(" "));
  if (words.length <= n) return words.map((l, i) => (i < words.length - 1 ? tidy(l) : l));
  // split into exactly n lines so the longest line is as short as possible (ties: the most even)
  const W = words.length;
  const span = (i, j) => len(words.slice(i, j).join(" "));
  const memo = new Map();
  const best = (i, k) => {
    // lay words[i..] onto k lines
    const key = i * 64 + k;
    if (memo.has(key)) return memo.get(key);
    let r;
    if (k === 1) {
      const l = span(i, W);
      r = { max: l, sq: l * l, cuts: [] };
    } else {
      r = { max: Infinity, sq: Infinity, cuts: [] };
      for (let j = i + 1; j <= W - k + 1; j++) {
        const l = span(i, j);
        const rest = best(j, k - 1);
        const max = Math.max(l, rest.max);
        const sq = l * l + rest.sq;
        if (max < r.max || (max === r.max && sq < r.sq)) r = { max, sq, cuts: [j, ...rest.cuts] };
      }
    }
    memo.set(key, r);
    return r;
  };
  const cuts = [0, ...best(0, n).cuts, W];
  const lines = [];
  for (let c = 0; c + 1 < cuts.length; c++) lines.push(words.slice(cuts[c], cuts[c + 1]).join(" "));
  return lines.map((l, i) => (i < lines.length - 1 ? tidy(l) : l));
}

/**
 * Lines and a size for a text block in maxW: one line first (shrinking down to `shrink` of the
 * size), then wrapped onto up to maxLines lines, smaller step by step down to `min`. When it still
 * won't fit it is balanced over maxLines and shrunk below min, and `small` is set (the piece warns).
 * o.title: a title, which stays on one line down to TITLE_FLOOR of its size (never under 7 pt)
 * and wraps only when it needs less than that; other text wraps below LINE_FLOOR (o.shrink
 * overrides both). Either wraps only onto lines that print larger than the one line would: else
 * the one line stays, at its smaller size.
 * @returns {{ lines: string[], size: number, small: boolean }}
 */
export function fitLines(text, maxW, o) {
  const size = o.size || 3.5;
  const full = size;
  const min = Math.min(size, o.min == null ? MIN_SIZE : o.min);
  const maxLines = Math.max(1, o.maxLines || 1);
  const t = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
  if (!t) return { lines: [], size, small: false };
  const title = !!o.title && maxLines > 1;
  const shrink = o.shrink == null ? (title ? TITLE_FLOOR : maxLines > 1 ? LINE_FLOOR : 0) : o.shrink;
  // a title never goes under 7 pt to stay on one line
  const floor = title ? Math.max(size * shrink, Math.min(size, MIN_SIZE)) : size * shrink;
  const one = fitText(t, maxW, { ...o, size, force: true });
  if (one >= floor && one >= min) return { lines: [t], size: Math.min(size, one), small: false };
  if (maxLines > 1) {
    // size, 95 %, 90 % ... and last of all min itself
    for (let i = 0, s = size; ; i++) {
      const lines = wrap(t, maxW, { ...o, size: s });
      if (lines.length <= maxLines && lines.every((l) => textWidth(l, { ...o, size: s }) <= maxW)) {
        const size = Math.floor(s * 100) / 100;
        // wrapped smaller than the one line: the one line reads better
        if (size < one && one >= min && (!title || one >= Math.min(full, MIN_SIZE))) return { lines: [t], size: Math.min(full, one), small: false };
        // the same number of lines of even length reads better than a greedy wrap with a short last line
        const even = lines.length > 1 ? balance(t, lines.length) : lines;
        const ok = even.length === lines.length && even.every((l) => textWidth(l, { ...o, size }) <= maxW);
        return { lines: ok ? even : lines, size, small: false };
      }
      if (s <= min || i > 60) break;
      s = Math.max(min, s * 0.95);
    }
  }
  const lines = maxLines > 1 ? balance(t, maxLines) : [t];
  let s = size;
  for (const l of lines) s = Math.min(s, fitText(l, maxW, { ...o, size, force: true }));
  return { lines, size: s, small: s < min - 1e-9 };
}
