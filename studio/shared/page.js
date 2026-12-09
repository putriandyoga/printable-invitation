// Pure ES module: usable from Node and the browser.
// frame(page, { bleed }): adds 3 mm bleed + 5 mm slug with crop marks to an SVG or HTML page, or returns the page unchanged.
const BLEED = 3;
const SLUG = 5;
const OFFSET = BLEED + SLUG;
const MARK_LEN = 4;
const MARK_GAP = 1; // outside the bleed
const MARK_WIDTH = 0.0882; // 0.25 pt in mm

const num = (n) => String(Math.round(n * 1000) / 1000);
const escAttr = (s) => String(s).replace(/[&"<>]/g, (c) => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" }[c]));

// The 8 crop-mark lines around a w x h trim box placed at (OFFSET, OFFSET).
function cropMarks(w, h) {
  const lines = [];
  const line = (x1, y1, x2, y2) =>
    lines.push(`<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="#000" stroke-width="${MARK_WIDTH}"/>`);
  for (const tx of [OFFSET, OFFSET + w]) {
    for (const ty of [OFFSET, OFFSET + h]) {
      const left = tx === OFFSET;
      const top = ty === OFFSET;
      // horizontal mark beside the corner, vertical mark above/below it
      const hx1 = left ? tx - BLEED - MARK_GAP - MARK_LEN : tx + BLEED + MARK_GAP;
      line(hx1, ty, hx1 + MARK_LEN, ty);
      const vy1 = top ? ty - BLEED - MARK_GAP - MARK_LEN : ty + BLEED + MARK_GAP;
      line(tx, vy1, tx, vy1 + MARK_LEN);
    }
  }
  return lines.join("");
}

// A page is { w, h, svg } or { w, h, html }; an HTML page keeps its html and comes back as
// { w+16, h+16, html } with the bleed box, the page at 8 mm and the crop marks on top.
export function frame(page, { bleed = false } = {}) {
  if (!bleed) return page;
  const W = page.w + 2 * OFFSET;
  const H = page.h + 2 * OFFSET;
  const color = page.bleedColor || "#ffffff";
  const marks = cropMarks(page.w, page.h);
  if (typeof page.html === "string") {
    const html =
      `<div style="position:relative; width:${num(W)}mm; height:${num(H)}mm; overflow:hidden">` +
      `<div style="position:absolute; left:${SLUG}mm; top:${SLUG}mm; width:${num(page.w + 2 * BLEED)}mm; height:${num(page.h + 2 * BLEED)}mm; background:${escAttr(color)}"></div>` +
      `<div style="position:absolute; left:${OFFSET}mm; top:${OFFSET}mm; width:${num(page.w)}mm; height:${num(page.h)}mm">${page.html}</div>` +
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(W)} ${num(H)}" width="${num(W)}mm" height="${num(H)}mm" style="position:absolute; left:0; top:0; pointer-events:none">${marks}</svg>` +
      `</div>`;
    return { ...page, w: W, h: H, html };
  }
  const inner = String(page.svg || "").replace(/^\s*<svg\b/, '<svg style="overflow:visible"');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(W)} ${num(H)}" width="${num(W)}mm" height="${num(H)}mm">` +
    `<rect x="${SLUG}" y="${SLUG}" width="${num(page.w + 2 * BLEED)}" height="${num(page.h + 2 * BLEED)}" fill="${escAttr(color)}"/>` +
    `<g transform="translate(${OFFSET} ${OFFSET})">${inner}</g>` +
    marks +
    `</svg>`;
  return { ...page, w: W, h: H, svg };
}
