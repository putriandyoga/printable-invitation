// Pure ES module: usable from Node and the browser.
// Rows guests write on, shared by the guest book and the wish cards: a ruled or dotted line, a
// labelled line ("From: ......") and a row of tick boxes for a "who is more ...?" question.
import { styleOf } from "../layout.js";
import { textWidth, MIN_SIZE } from "../fitText.js";

const r2 = (n) => Math.round(n * 100) / 100;

// A writing line from x1 to x2 at y: dotted in the accent colour, else a thin rule in the line colour.
export function rule(x1, x2, y, tone, dotted = false) {
  return `<path d="M${r2(x1)} ${r2(y)}H${r2(x2)}" stroke="${dotted ? tone.accent : tone.line}" stroke-width="${dotted ? ".35" : ".25"}"` +
    `${dotted ? ' stroke-dasharray=".35 .9" stroke-linecap="round"' : ""} fill="none"/>`;
}

/**
 * A row h mm tall at y: the label (if any) on the left and a line after it to x + w.
 * o.msg: the label in the script style and a solid rule (the wishes rows), else serif and dotted.
 */
export function labelRow(face, id, label, x, w, y, h, o = {}) {
  let s = "";
  let lx = x;
  if (label) {
    const f = face.fitLine(id, label, x, y + h - 5.2, Math.min(w * 0.62, w - 12), o.msg ? "script" : "small",
      o.msg ? { size: o.size || 4.5, anchor: "start", lh: 5.2, over: { color: "muted" } } : { size: o.size || 3.6, anchor: "start", lh: 5.2 });
    s += f.svg;
    lx = x + f.est + 1.6;
  }
  return s + rule(lx, x + w, y + h - 0.6, face.tone, !!label && !o.msg);
}

/**
 * Tick boxes with their names (bride, groom, both) across w mm. Each name gets the room its length
 * needs, at one shared size (smaller for long names, not under 7 pt); the spare room goes between.
 */
export function tickRow(face, id, list, x, w, y, h, { size = 3.5 } = {}) {
  const tokens = face.tokens;
  const st = styleOf(tokens, "small");
  const BOX = 3.2;
  const GAP = 1.6; // box to name
  const n = list.length;
  if (!n) return "";
  const est = (s, sz) => textWidth(s, { size: sz, font: st.font, caps: !!st.caps, track: st.track || 0, metrics: tokens.metrics });
  const need = (sz) => list.map((s) => BOX + GAP + est(s, sz));
  const sum = (sz) => need(sz).reduce((a, b) => a + b, 0) + 3 * (n - 1);
  // Names too long for one row at 7 pt go by their first word, as a guest would write them.
  if (sum(MIN_SIZE) > w) list = list.map((s) => String(s).trim().split(/\s+/)[0] || s);
  let sz = size;
  while (sz > MIN_SIZE && sum(sz) > w) sz = Math.max(MIN_SIZE, Math.round((sz - 0.1) * 100) / 100);
  const widths = need(sz);
  const total = widths.reduce((a, b) => a + b, 0);
  const spare = Math.max(0, w - total);
  // equal columns when the names are short enough, else just the spare room between them
  const even = widths.every((v) => v <= w / n);
  let bx = x;
  let s = "";
  list.forEach((name, i) => {
    const room = even ? w / n : widths[i] + (i < n - 1 ? spare / (n - 1) : 0);
    s += `<rect x="${r2(bx)}" y="${r2(y + h - BOX - 1)}" width="${BOX}" height="${BOX}" rx=".6" fill="none" stroke="${face.tone.line}" stroke-width=".3"/>`;
    s += face.fitLine(`${id}.${i}`, name, bx + BOX + GAP, y + h - 5.4, Math.max(1, Math.min(room, x + w - bx) - BOX - GAP), "small", { size: sz, anchor: "start", lh: 5 }).svg;
    bx += room;
  });
  return s;
}
