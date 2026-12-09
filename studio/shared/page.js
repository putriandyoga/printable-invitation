// Pure ES module: usable from Node and the browser.
// frame(page, { bleed }) -> { w, h, svg }: adds 3 mm bleed + 5 mm slug with crop marks, or returns the page unchanged.
const BLEED = 3;
const SLUG = 5;
const OFFSET = BLEED + SLUG;
const MARK_LEN = 4;
const MARK_GAP = 1; // outside the bleed
const MARK_WIDTH = 0.0882; // 0.25 pt in mm

const num = (n) => String(Math.round(n * 1000) / 1000);
const escAttr = (s) => String(s).replace(/[&"<>]/g, (c) => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" }[c]));

export function frame(page, { bleed = false } = {}) {
  if (!bleed) return page;
  const W = page.w + 2 * OFFSET;
  const H = page.h + 2 * OFFSET;
  const color = page.bleedColor || "#ffffff";
  const inner = String(page.svg || "").replace(/^\s*<svg\b/, '<svg style="overflow:visible"');
  const lines = [];
  const line = (x1, y1, x2, y2) =>
    lines.push(`<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="#000" stroke-width="${MARK_WIDTH}"/>`);
  for (const tx of [OFFSET, OFFSET + page.w]) {
    for (const ty of [OFFSET, OFFSET + page.h]) {
      const left = tx === OFFSET;
      const top = ty === OFFSET;
      // horizontal mark beside the corner, vertical mark above/below it
      const hx1 = left ? tx - BLEED - MARK_GAP - MARK_LEN : tx + BLEED + MARK_GAP;
      line(hx1, ty, hx1 + MARK_LEN, ty);
      const vy1 = top ? ty - BLEED - MARK_GAP - MARK_LEN : ty + BLEED + MARK_GAP;
      line(tx, vy1, tx, vy1 + MARK_LEN);
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(W)} ${num(H)}" width="${num(W)}mm" height="${num(H)}mm">` +
    `<rect x="${SLUG}" y="${SLUG}" width="${num(page.w + 2 * BLEED)}" height="${num(page.h + 2 * BLEED)}" fill="${escAttr(color)}"/>` +
    `<g transform="translate(${OFFSET} ${OFFSET})">${inner}</g>` +
    lines.join("") +
    `</svg>`;
  return { ...page, w: W, h: H, svg };
}
