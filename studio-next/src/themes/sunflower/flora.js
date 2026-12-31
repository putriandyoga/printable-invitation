// Pure ES module: usable from Node and the browser.
// The sunflower pages' shared drawing helpers as string returns (all units mm unless noted).
// Copied from date-night-cards.html (symbols, bouquet, corners, divider, frame, names, cut marks) and
// guest-book-new.html (monogram seal); bouquetHtml mirrors fillBouquets() / .bq in invitation-v1.html.
// Keep the numbers identical: parity tests compare against those pages.
import { escHtml } from "../../engine/text.js";
import { textWidth } from "../../engine/core/fitText.js";
import { fittedMetrics } from "../../engine/core/fontWidths.js";
import widths from "./widths.js";
import { MIN_MM, layLines, baselines } from "./wrap.js";

// The Sunflower fonts' measured widths (the core pieces' widths.js), for fitting the pages' names.
const METRICS = fittedMetrics(widths);
// The estimate's margin: these pages print weights and spacings the widths were not checked at.
const SAFE = 1.04;

const isCaps = (t) => t === t.toLocaleUpperCase("id") && /\p{Lu}/u.test(t);

// A line's estimated width (mm) in a Sunflower font: "display" (Playfair Display), "serif"
// (Cormorant Garamond), "sans" (DM Sans) or "script" (Dancing Script), with the estimate's margin.
// ls: letter spacing at `size`; it scales with the size.
export function widthIn({ font = "display", ls = 0, weight = 500, italic = false, size: base = 1 } = {}) {
  return (str, size) =>
    textWidth(str, { size, font, caps: isCaps(str), ls: (ls * size) / base, metrics: METRICS, weight, italic }) * SAFE;
}

// textLines' layout: { size, lines } (see wrap.js layLines).
export function textLayout(text, size, maxW, { font = "display", ls = 0, weight = 500, italic = false, min = MIN_MM, maxLines = 3 } = {}) {
  return layLines(text, size, maxW, widthIn({ font, ls, weight, italic, size }), { min, maxLines });
}

/**
 * A text line, or two or three, centred at x: the text keeps `size` when it fits maxW, shrinks to
 * fit one line while that stays at `min` or more (7 pt in the page's units), and otherwise breaks
 * onto up to 3 lines (see wrap.js). `at`: where y is: "middle" (default, the one line's baseline;
 * more lines are centred on it) or "bottom" (the last line's baseline; more lines go up).
 * attrs: the <text>'s other attributes (without x, y and font-size). lh: line pitch in em.
 */
export function textLines(x, y, text, size, maxW, { font = "display", ls = 0, weight = 500, italic = false, min = MIN_MM, attrs = "", lh = 1.2, at = "middle", maxLines = 3 } = {}) {
  const lay = textLayout(text, size, maxW, { font, ls, weight, italic, min, maxLines });
  const n = lay.lines.length, pitch = lay.size * lh;
  const ys = at === "bottom" ? lay.lines.map((_, i) => f(y - (n - 1 - i) * pitch)) : baselines(y, n, pitch);
  const lsAttr = ls ? ` letter-spacing="${f((ls * lay.size) / size)}"` : "";
  return lay.lines.map((l, i) => `<text x="${x}" y="${ys[i]}" font-size="${lay.size}"${lsAttr} ${attrs}>${escHtml(l)}</text>`).join("");
}

const f = (n) => Math.round(n * 100) / 100;

function sunflower() {
  let s = '<symbol id="sf" viewBox="-50 -50 100 100"><g fill="#F4B731">';
  for (let i = 0; i < 14; i++) s += '<ellipse cx="0" cy="-33" rx="8.2" ry="17" transform="rotate(' + (i * 360) / 14 + ')"/>';
  s += '</g><g fill="#FFDB3D">';
  for (let i = 0; i < 14; i++) s += '<ellipse cx="0" cy="-31" rx="7.6" ry="15.5" transform="rotate(' + ((i + 0.5) * 360) / 14 + ')"/>';
  s += "</g>";
  for (let i = 0; i < 14; i++)
    s += '<path d="M0 -20V-42" stroke="#F4B731" stroke-width=".9" opacity=".55" stroke-linecap="round" fill="none" transform="rotate(' + ((i + 0.5) * 360) / 14 + ')"/>';
  s += '<circle r="18" fill="#76543A"/><circle r="14.5" fill="#5E4230"/>';
  [[5, "1.3 3.8"], [9, "1.7 4.0"], [12.5, "2 4.4"]].forEach((a) => {
    s += '<circle r="' + a[0] + '" fill="none" stroke="#F4B731" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="' + a[1] + '" opacity=".9"/>';
  });
  return s + "</symbol>";
}

function daisy() {
  let s = '<symbol id="dz" viewBox="-50 -50 100 100">';
  for (let i = 0; i < 10; i++)
    s += '<ellipse cx="0" cy="-30" rx="7.2" ry="17" fill="#FFFDF5" stroke="#E0CE9A" stroke-width="1.2" transform="rotate(' + i * 36 + ')"/>';
  return s + '<circle r="12" fill="#FFDB3D" stroke="#F4B731" stroke-width="1.5"/><circle r="5" fill="#F4B731"/></symbol>';
}

export const SYMBOLS =
  "<defs>" +
  sunflower() +
  daisy() +
  '<symbol id="leaf" viewBox="0 0 40 28"><path d="M0 14C9 -2 28 -2 40 14 28 30 9 30 0 14Z" fill="#A8B58A"/><path d="M2 14H36" stroke="#68794D" stroke-width="1.3" stroke-linecap="round" opacity=".6"/></symbol>' +
  '<symbol id="heart" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C1 8.5 3 5 6.4 5c2 0 3.5 1.1 5.6 3.2C14.1 6.1 15.6 5 17.6 5 21 5 23 8.5 21.6 11.8 19.5 16.4 12 21 12 21z" fill="currentColor"/></symbol>' +
  '<symbol id="star" viewBox="0 0 24 24"><path d="M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7z" fill="currentColor"/></symbol>' +
  '<symbol id="bfly" viewBox="0 0 60 40"><path d="M30 20C22 4 6 2 4 12c-1 8 8 12 16 10-6 2-12 6-9 12 3 5 14 2 19-14z" fill="currentColor"/><path d="M30 20C38 4 54 2 56 12c1 8-8 12-16 10 6 2 12 6 9 12-3 5-14 2-19-14z" fill="currentColor"/><circle cx="14" cy="13" r="3" fill="#FFF8E7" opacity=".85"/><circle cx="46" cy="13" r="3" fill="#FFF8E7" opacity=".85"/><path d="M30 12v18" stroke="#76543A" stroke-width="2.4" stroke-linecap="round"/><path d="M30 12q-4-7-8-8M30 12q4-7 8-8" fill="none" stroke="#76543A" stroke-width="1.2" stroke-linecap="round"/></symbol>' +
  "</defs>";

// One corner bunch in a 100-unit box scaled to S, anchored at (x, y); sx/sy = -1 mirror it.
export function bouquet(x, y, S, { sx = 1, sy = 1 } = {}) {
  const p = (v) => f((v / 100) * S);
  const leaf = (l, t, r) => {
    const w = (34 / 100) * S;
    const h = (w * 28) / 40;
    return '<use href="#leaf" x="' + p(l) + '" y="' + p(t) + '" width="' + f(w) + '" height="' + f(h) +
      '" transform="rotate(' + r + " " + f(p(l) + w / 2) + " " + f(p(t) + h / 2) + ')"/>';
  };
  const box = (sym, l, t, w) => '<use href="#' + sym + '" x="' + p(l) + '" y="' + p(t) + '" width="' + p(w) + '" height="' + p(w) + '"/>';
  return (
    '<g transform="translate(' + x + " " + y + ") scale(" + sx + " " + sy + ')">' +
    leaf(46, 2, 25) + leaf(2, 50, 75) + leaf(42, 52, -20) +
    box("sf", 0, 0, 62) + box("sf", 48, 30, 38) + box("sf", 12, 58, 26) +
    box("dz", 62, 6, 15) + box("dz", 36, 70, 15) +
    "</g>"
  );
}

// Bouquets in the corners of a w x h page, 6.5 mm in. which: any of "tl tr bl br" (default all);
// Sb = size of the bottom pair when it differs from S.
export function corners(w, h, S, which = "tl tr bl br", Sb) {
  Sb = Sb || S;
  const set = Array.isArray(which) ? which : String(which).split(/[\s,]+/);
  let s = "";
  if (set.includes("tl")) s += bouquet(6.5, 6.5, S, { sx: 1, sy: 1 });
  if (set.includes("tr")) s += bouquet(f(w - 6.5), 6.5, S, { sx: -1, sy: 1 });
  if (set.includes("bl")) s += bouquet(6.5, f(h - 6.5), Sb, { sx: 1, sy: -1 });
  if (set.includes("br")) s += bouquet(f(w - 6.5), f(h - 6.5), Sb, { sx: -1, sy: -1 });
  return s;
}

// Sage double frame with the gold dashed line, m mm from the paper edge.
export function frame(w, h, m) {
  m = m || 8;
  const n = m + 2.4;
  return (
    '<rect x="' + m + '" y="' + m + '" width="' + (w - 2 * m) + '" height="' + (h - 2 * m) +
    '" rx="3" fill="none" stroke="#A8B58A" stroke-width=".35"/>' +
    '<rect x="' + n + '" y="' + n + '" width="' + f(w - 2 * n) + '" height="' + f(h - 2 * n) +
    '" rx="2" fill="none" stroke="rgba(217,164,65,.8)" stroke-width=".2" stroke-dasharray=".9 .7"/>'
  );
}

export function divider(cx, cy, half) {
  return (
    '<path d="M' + (cx - half) + " " + cy + "H" + (cx - 7) + "M" + (cx + 7) + " " + cy + "H" + (cx + half) +
    '" stroke="#D9A441" stroke-width=".4" stroke-linecap="round" opacity=".85"/>' +
    '<circle cx="' + (cx - half - 4) + '" cy="' + cy + '" r=".9" fill="#A8B58A"/>' +
    '<circle cx="' + (cx + half + 4) + '" cy="' + cy + '" r=".9" fill="#A8B58A"/>' +
    '<use href="#sf" x="' + (cx - 3.4) + '" y="' + (cy - 3.4) + '" width="6.8" height="6.8"/>'
  );
}

// The couple's "&" in a laid-out line (a private-use character, so an "&" in a name stays text).
const AND = "\uE000";

// One line of the couple's names: words around the gold script "&" (tspan).
function namesLine(x, y, size, amp, ls, text) {
  const AMP = '<tspan font-family="Dancing Script,cursive" font-weight="700" font-size="' + amp + '" letter-spacing="0" fill="#D9A441">&amp;</tspan>';
  const body = String(text).split(AND).map(escHtml).join(AMP);
  return (
    '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-weight="500" font-size="' +
    size + '" letter-spacing="' + ls + '" fill="#76543A">' + body.trim() + "</text>"
  );
}

/**
 * Where the couple's names go: { size, amp, ls, lines }. size, amp (the gold script "&") and ls
 * (letter spacing) are the source's one-line sizes; maxW the room (mm, or (line, lines) => mm);
 * min the smallest size, 7 pt in the page's units. Names that fit keep the source's sizes; longer
 * ones shrink, the "&" and spacing with them, while one line stays at min or more, and then break
 * onto two or three lines (bride, "&", groom; a long name split at a space).
 */
export function namesLayout(size, bride, groom, { amp, ls, maxW, min = MIN_MM, maxLines = 3, more = false } = {}) {
  const text = `${bride} ${AND} ${groom}`;
  if (!maxW) return { size, amp, ls, lines: [text] };
  const ka = amp / size, kl = ls / size;
  // as the line prints: the names in capitals with their spaces, and a script "&" for each "&"
  const width = (str, s) => {
    const amps = str.split(" ").filter((w) => w === AND).length;
    const rest = str.split(AND).join("");
    return (
      textWidth(rest, { size: s, font: "display", caps: true, ls: kl * s, metrics: METRICS, weight: 500 }) +
      amps * textWidth("&", { size: ka * s, font: "script", metrics: METRICS, weight: 700 })
    ) * SAFE;
  };
  // a line that holds part of each name (around its "&") only when that prints much larger
  const weight = (lines) => (lines.some((l) => l.includes(` ${AND} `)) ? 0.8 : 1);
  const lay = layLines(text, size, maxW, width, { min, maxLines, weight, more });
  const k = lay.size / size;
  return k === 1 ? { size, amp, ls, lines: lay.lines } : { size: f(lay.size), amp: f(amp * k), ls: f(ls * k), lines: lay.lines };
}

// The names as laid out by namesLayout, centred at x, lines lh em apart: baselines from y for
// at "top", centred on y (the one line's baseline) for "middle".
export function namesSvg(x, y, lay, { lh = 1.25, at = "middle" } = {}) {
  const n = lay.lines.length, pitch = lay.size * lh;
  const ys = at === "top" ? lay.lines.map((_, i) => f(y + i * pitch)) : baselines(y, n, pitch);
  return lay.lines.map((l, i) => namesLine(x, ys[i], lay.size, lay.amp, lay.ls, l)).join("");
}

// "BRIDE & GROOM" centred at x; amp = size of the gold script ampersand, ls = letter spacing.
// maxW (mm) and min: see namesLayout. Names that fit print as the source page has them.
export function names(x, y, size, bride, groom, { amp, ls, maxW, min, lh } = {}) {
  return namesSvg(x, y, namesLayout(size, bride, groom, { amp, ls, maxW, min }), { lh });
}

// Monogram seal: sage ring, dotted gold ring (dots), sunflower crown, "P & Y" inside.
// The guest-book original is R = 38 (initial size 25); text sizes scale with R. The date line is the caller's.
export function seal(cx, cy, R, initials, dots = true) {
  const k = R / 38;
  const [a, b] = initials || ["", ""];
  let s = '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="#A8B58A" stroke-width=".47"/>';
  if (dots)
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + f((R * 47) / 49.4) +
      '" fill="none" stroke="#D9A441" stroke-width=".26" stroke-dasharray=".86 1.2"/>';
  s += '<circle cx="' + cx + '" cy="' + (cy - R) + '" r="6.6" fill="#fff"/>' +
    '<use href="#sf" x="' + (cx - 5.9) + '" y="' + (cy - R - 5.9) + '" width="11.8" height="11.8"/>';
  s += '<text x="' + cx + '" y="' + f(cy + 6 * k) +
    '" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-style="italic" font-weight="500" font-size="' + f(25 * k) +
    '" letter-spacing=".4" fill="#76543A">' + escHtml(a) +
    ' <tspan font-family="Dancing Script,cursive" font-style="normal" font-weight="600" font-size="' + f(15.5 * k) +
    '" fill="#D9A441">&amp;</tspan> ' + escHtml(b) + "</text>";
  return s;
}

// Cut ticks on the page margins and crosses at the inner grid points of a cols x rows sheet.
export function cutMarks(w, h, cols, rows) {
  let d = "";
  const xs = [];
  const ys = [];
  for (let i = 1; i < cols; i++) xs.push(f((w * i) / cols));
  for (let j = 1; j < rows; j++) ys.push(f((h * j) / rows));
  xs.forEach((x) => {
    d += "M" + x + " 0V5M" + x + " " + (h - 5) + "V" + h;
    ys.forEach((y) => { d += "M" + (x - 2) + " " + y + "H" + (x + 2) + "M" + x + " " + (y - 2) + "V" + (y + 2); });
  });
  ys.forEach((y) => { d += "M0 " + y + "H5M" + (w - 5) + " " + y + "H" + w; });
  return '<svg class="cut" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true"><path d="' + d + '" stroke="#9a8f80" stroke-width=".2"/></svg>';
}

const SIZES = ["xxs", "xs", "sm", "md"];
// The div.bq markup fillBouquets() builds in invitation-v1.html; the page's CSS positions it.
// pos: optional corner class "tl" | "tr" | "bl" | "br".
export function bouquetHtml(size, pos) {
  if (!SIZES.includes(size)) throw new Error("bouquetHtml: size must be one of " + SIZES.join(", "));
  const cls = "bq " + size + (pos && /^(tl|tr|bl|br)$/.test(pos) ? " " + pos : "");
  return (
    '<div class="' + cls + '" aria-hidden="true">' +
    '<svg class="lf a"><use href="#leaf"/></svg><svg class="lf b"><use href="#leaf"/></svg><svg class="lf c"><use href="#leaf"/></svg>' +
    '<svg class="sf big"><use href="#sf"/></svg><svg class="sf mid"><use href="#sf"/></svg><svg class="sf small"><use href="#sf"/></svg>' +
    '<svg class="dz d1"><use href="#dz"/></svg><svg class="dz d2"><use href="#dz"/></svg></div>'
  );
}
