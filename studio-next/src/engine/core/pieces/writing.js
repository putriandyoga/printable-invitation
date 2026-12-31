// Pure ES module: usable from Node and the browser.
// Rows guests write on, shared by the guest book and the wish cards: a ruled or dotted line, a
// labelled line ("From: ......") and a row of tick boxes for a "who is more ...?" question.
import { styleOf } from "../layout.js";
import { textWidth, balance, MIN_SIZE, LINE_FLOOR } from "../fitText.js";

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

const BOX = 3.2;
const GAP = 1.6; // box to name
const MAX_LINES = 3;

/**
 * How the names of a tick row fit w mm: each name's lines, the shared size, and the room the
 * extra lines need above the row. Each name gets the room its length needs, at one shared size
 * (smaller for long names, not under 7 pt). Names too long for one row at 7 pt are broken onto
 * two or three lines, the widest first, every word kept (the couple's short names print as
 * entered); only when that still can't fit do they print smaller than 7 pt (small).
 * @returns {{ names: string[][], size: number, lines: number, lh: number, extra: number, small: boolean }}
 */
export function planTicks(face, list, w, { size = 3.5 } = {}) {
  const tokens = face.tokens;
  const st = styleOf(tokens, "small");
  const n = list.length;
  const est = (s, sz) => textWidth(s, { size: sz, font: st.font, caps: !!st.caps, track: st.track || 0, metrics: tokens.metrics, italic: !!st.italic, weight: st.weight, nums: st.nums });
  let names = list.map((s) => [String(s)]);
  const needOf = (ls, sz) => BOX + GAP + Math.max(...ls.map((l) => est(l, sz)));
  const sumOf = (nm, sz) => nm.reduce((a, ls) => a + needOf(ls, sz), 0) + 3 * (n - 1);
  const sum = (sz) => sumOf(names, sz);
  // the largest size, in 0.1 mm steps down to 7 pt, the names fit at
  const sizeOf = (nm) => {
    let sz = size;
    while (sz > MIN_SIZE && sumOf(nm, sz) > w) sz = Math.max(MIN_SIZE, Math.round((sz - 0.1) * 100) / 100);
    return sz;
  };
  if (n) {
    // the widest name takes another line while the names would not fit at 7 pt, or would print
    // under LINE_FLOOR of their size and the extra line lets them print larger (fitText's rule)
    const words = list.map((s) => String(s).trim().split(/\s+/).filter(Boolean).length);
    for (;;) {
      const sz = sizeOf(names);
      const fits = sumOf(names, MIN_SIZE) <= w;
      if (fits && sz >= size * LINE_FLOOR) break;
      let pick = -1;
      names.forEach((ls, i) => {
        if (ls.length < Math.min(MAX_LINES, words[i]) && (pick < 0 || needOf(ls, sz) > needOf(names[pick], sz))) pick = i;
      });
      if (pick < 0) break;
      const more = names.map((ls, i) => (i === pick ? balance(String(list[pick]).trim(), ls.length + 1) : ls));
      if (fits && sizeOf(more) <= sz) break;
      names = more;
    }
  }
  let sz = sizeOf(names);
  let small = false;
  if (n && sum(sz) > w) {
    // still too wide at 7 pt: one size that fits, under 7 pt
    small = true;
    while (sz > 0.5 && sum(sz) > w) sz = Math.round((sz - 0.05) * 100) / 100;
  }
  const lines = Math.max(1, ...names.map((ls) => ls.length));
  const lh = r2(sz * 1.12);
  return { names, size: sz, lines, lh, extra: r2((lines - 1) * lh), small, widths: names.map((ls) => needOf(ls, sz)) };
}

/**
 * Tick boxes with their names (bride, groom, both) across w mm, as planTicks lays them out. The
 * last line of each name sits on the row's baseline; a name broken onto more lines rises above it
 * by plan.extra, which the caller leaves free.
 */
export function tickRow(face, id, list, x, w, y, h, { size = 3.5 } = {}) {
  const n = list.length;
  if (!n) return "";
  const plan = planTicks(face, list, w, { size });
  const sz = plan.size;
  if (plan.small) face.notes.push("A name on the tick boxes is too long and prints smaller than 7 pt");
  const fit = sz < MIN_SIZE ? { min: sz } : {};
  const widths = plan.widths;
  const total = widths.reduce((a, b) => a + b, 0);
  const spare = Math.max(0, w - total);
  // equal columns when the names are short enough, else just the spare room between them
  const even = widths.every((v) => v <= w / n);
  let bx = x;
  let s = "";
  plan.names.forEach((lines, i) => {
    const room = even ? w / n : widths[i] + (i < n - 1 ? spare / (n - 1) : 0);
    const maxW = Math.max(1, Math.min(room, x + w - bx) - BOX - GAP);
    // a name on two or three lines: the box sits level with the middle of the name
    const lift = ((lines.length - 1) * plan.lh) / 2;
    s += `<rect x="${r2(bx)}" y="${r2(y + h - BOX - 1 - lift)}" width="${BOX}" height="${BOX}" rx=".6" fill="none" stroke="${face.tone.line}" stroke-width=".3"/>`;
    lines.forEach((l, j) => {
      const lid = lines.length === 1 ? `${id}.${i}` : `${id}.${i}.${j}`;
      s += face.fitLine(lid, l, bx + BOX + GAP, y + h - 5.4 - (lines.length - 1 - j) * plan.lh, maxW, "small", { size: sz, anchor: "start", lh: 5, ...fit }).svg;
    });
    bx += room;
  });
  return s;
}
