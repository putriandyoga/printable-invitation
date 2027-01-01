// Pure ES module: usable from Node and the browser.
// Line breaking for the Sunflower pages' long texts: a text keeps its size when it fits, shrinks to
// fit one line while it can stay at 7 pt or more, and otherwise breaks onto two or three balanced
// lines at the largest size those lines fit (never under 7 pt). The pages' own texts fit, so they
// print exactly as the source pages do; only long names, venues and the like get here.

// 7 pt in mm, the smallest text the studio prints.
export const MIN_MM = (7 * 25.4) / 72;

// 7 pt on paper in the units of a page drawn on a grid `gridW` wide and printed `paperW` mm wide.
export const minFor = (gridW, paperW) => MIN_MM * (gridW / paperW);


// The largest size (<= base) at which width(text, size) <= maxW, from two samples (a width is
// size times the glyphs plus fixed letter spacing, so it is linear in the size).
export function sizeFor(text, base, maxW, width) {
  const w1 = width(text, base);
  if (w1 <= maxW) return base;
  const w0 = width(text, base / 2);
  const per = (w1 - w0) / (base / 2); // width per unit of size
  const fixed = w1 - per * base;
  return per > 0 ? Math.max(0, (maxW - fixed) / per) : 0;
}

// Every way to break `words` into n lines (each at least one word), as arrays of strings.
function* splits(words, n) {
  if (n === 1) {
    yield [words.join(" ")];
    return;
  }
  for (let i = 1; i <= words.length - n + 1; i++) {
    for (const rest of splits(words.slice(i), n - 1)) yield [words.slice(0, i).join(" "), ...rest];
  }
}

/**
 * Lays `text` out in `maxW` (a number, or (line index, line count) => width).
 * width(str, size) estimates a line's width. Returns { size, lines }: one line at the largest size
 * <= base that fits, if that is at least `min`; else the fewest lines (up to maxLines), split where
 * they fit largest, at the largest size they all fit (<= base, and at least min: past maxLines at
 * 7 pt the lines are as balanced as they can be, and the caller's test reports what still overflows).
 * weight(lines) (default 1) ranks a split below the size it allows: 0.8 makes a split win only
 * when it prints a quarter larger than the others. With `more`, a split that weight ranks down
 * (one that breaks inside a name) may give way to one more line that ranks higher.
 */
export function layLines(text, base, maxW, width, { min = MIN_MM, maxLines = 3, weight = () => 1, more = false } = {}) {
  const room = typeof maxW === "function" ? maxW : () => maxW;
  const t = String(text == null ? "" : text).trim();
  const one = sizeFor(t, base, room(0, 1), width);
  const floor = Math.min(min, base);
  // a size rounded down to 0.01, but never under the floor (7 pt is 2.4694 mm: 2.47, not 2.46)
  const r2 = (n) => Math.max(Math.floor(n * 100) / 100, Math.min(base, Math.ceil(floor * 100) / 100));
  if (one >= floor) return { size: one >= base ? base : r2(one), lines: [t] };
  const words = t.split(/\s+/);
  let best = null;
  let kept = null; // with `more`: the best split so far that reaches min
  const done = (b) => ({ size: b.size >= base ? base : r2(b.size), lines: b.lines });
  for (let n = 2; n <= Math.min(maxLines, words.length); n++) {
    best = null;
    for (const lines of splits(words, n)) {
      const s = Math.min(base, ...lines.map((l, i) => sizeFor(l, base, room(i, n), width)));
      // a split that reaches min beats one that does not, whatever their weights
      const rank = s * weight(lines) + (s >= floor ? 1000 : 0);
      if (!best || rank > best.rank) best = { size: s, rank, lines };
    }
    if (best && best.size >= floor) {
      if (!more) return done(best);
      if (!kept || best.rank > kept.rank) kept = best;
      if (weight(kept.lines) >= 1) return done(kept);
    }
  }
  if (kept) return done(kept);
  return best ? { size: r2(floor), lines: best.lines } : { size: r2(floor), lines: [t] };
}

// The baselines of n lines lh apart, centred on the one line's baseline y.
export const baselines = (y, n, lh) => Array.from({ length: n }, (_, i) => Math.round((y + (i - (n - 1) / 2) * lh) * 100) / 100);
