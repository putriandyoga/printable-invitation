// Pure ES module: usable from Node and the browser.
// Skyline packing in mm, moved unchanged from collection/keepsake-print.html.
// pack(items, W, H, gap, rotate): items are {w, h, ...}; sorted in place, largest first.
// Returns pages [{ sky, items: [{ it, x, y, w, h, rot }], dx, dy }]; dx centres the block across W.

function newPage(W) {
  return { sky: [{ x: 0, y: 0, w: W }], items: [] };
}

function fitAt(sky, i, w) {
  let need = w;
  let y = 0;
  let j = i;
  while (need > 0) {
    if (j >= sky.length) return -1;
    y = Math.max(y, sky[j].y);
    need -= sky[j].w;
    j++;
  }
  return y;
}

function place(page, x, y, w, h) {
  const out = [];
  for (const s of page.sky) {
    const s0 = s.x;
    const s1 = s.x + s.w;
    if (s1 <= x || s0 >= x + w) {
      out.push(s);
      continue;
    }
    if (s0 < x) out.push({ x: s0, y: s.y, w: x - s0 });
    if (s1 > x + w) out.push({ x: x + w, y: s.y, w: s1 - x - w });
  }
  out.push({ x, y: y + h, w });
  out.sort((a, b) => a.x - b.x);
  // merge level neighbours
  const m = [];
  for (const s of out) {
    const l = m[m.length - 1];
    if (l && Math.abs(l.y - s.y) < 0.01 && Math.abs(l.x + l.w - s.x) < 0.01) l.w += s.w;
    else m.push({ x: s.x, y: s.y, w: s.w });
  }
  page.sky = m;
}

function best(page, w, h, W, H) {
  let b = null;
  for (let i = 0; i < page.sky.length; i++) {
    const x = page.sky[i].x;
    if (x + w > W + 0.01) break;
    const y = fitAt(page.sky, i, w);
    if (y < 0 || y + h > H + 0.01) continue;
    if (!b || y + h < b.top - 0.01 || (Math.abs(y + h - b.top) < 0.01 && x < b.x)) b = { x, y, top: y + h };
  }
  return b;
}

/**
 * Packs pieces onto as few pages as it can (a skyline packer). Pieces too big for the area are
 * left out. The list is sorted in place, largest first.
 * @template {{ w: number, h: number }} T
 * @param {T[]} list
 * @param {number} W
 * @param {number} H
 * @param {number} gap
 * @param {boolean} rotate
 * @returns {{ sky: { x: number, y: number, w: number }[], items: { it: T, x: number, y: number, w: number, h: number, rot: boolean }[], dx: number, dy: number }[]}
 */
export function pack(list, W, H, gap, rotate) {
  // W, H: usable area; every piece is grown by gap, the area too, so gaps sit only between pieces
  const pages = [];
  list.sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
  for (const it of list) {
    let opts = [{ w: it.w, h: it.h, rot: false }];
    if (rotate && Math.abs(it.w - it.h) > 0.5) opts.push({ w: it.h, h: it.w, rot: true });
    opts = opts.filter((o) => o.w <= W + 0.01 && o.h <= H + 0.01);
    if (!opts.length) continue;
    let done = false;
    for (let p = 0; p < pages.length && !done; p++) {
      let pick = null;
      for (const o of opts) {
        const b = best(pages[p], o.w + gap, o.h + gap, W + gap, H + gap);
        if (b && (!pick || b.top < pick.b.top - 0.01)) pick = { b, o };
      }
      if (pick) {
        place(pages[p], pick.b.x, pick.b.y, pick.o.w + gap, pick.o.h + gap);
        pages[p].items.push({ it, x: pick.b.x, y: pick.b.y, w: pick.o.w, h: pick.o.h, rot: pick.o.rot });
        done = true;
      }
    }
    if (!done) {
      const pg = newPage(W + gap);
      const o0 = opts[0];
      // on a fresh page, upright unless only sideways fits
      place(pg, 0, 0, o0.w + gap, o0.h + gap);
      pg.items.push({ it, x: 0, y: 0, w: o0.w, h: o0.h, rot: o0.rot });
      pages.push(pg);
    }
  }
  // centre each page's block of pieces across the width
  for (const pg of pages) {
    let R = 0;
    for (const p of pg.items) R = Math.max(R, p.x + p.w);
    pg.dx = (W - R) / 2;
    pg.dy = 0;
  }
  return pages;
}
