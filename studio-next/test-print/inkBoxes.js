// Finds text printed over other text in an open print view. Each run of text (a line of a text
// node) gets an ink box: its advance box across, and from the top of its tallest glyph to the
// bottom of its deepest one (canvas measureText with the run's own font, placed on the run's
// baseline) down, in mm from the page's corner. Where two runs' boxes meet, each letter gets its
// own ink box the same way, and two runs overlap when two of their letters' ink boxes share more
// than `tol` mm both ways and the two glyphs, drawn alone on a canvas, really share ink there (so
// a swash or a descender reaching into the gap between two letters of the next line is not
// counted). Runs in one SVG <text> (a name and its "&" tspan) are not compared with each other,
// and turned text (a sign printed sideways) is left out: its box is not its ink.

// [{ page, a, b, x, y, near, at }] for each pair of overlapping runs (x, y: the largest overlap of
// two letters, in mm; near: the runs' boxes start within 1 mm of each other, as a shadow copy
// does; at: that overlap's top left corner, in mm on the page; em: its height in the smaller
// text's font size).
// draw: also outline each run's ink box on the page (to look at the boxes in a screenshot).
export async function textOverlaps(page, tol = 0.3, { draw = false } = {}) {
  return page.evaluate(({ tol, draw }) => {
    const MM = 96 / 25.4;
    const ctx = document.createElement("canvas").getContext("2d");
    const htmlScale = (el) => {
      let k = 1;
      let turned = false;
      for (let e = el; e && e.nodeType === 1; e = e.parentElement || (e.getRootNode() && e.getRootNode().host)) {
        const cs = getComputedStyle(e);
        if (cs.transform && cs.transform !== "none") {
          const m = new DOMMatrix(cs.transform);
          if (Math.abs(m.b) > 1e-3 || Math.abs(m.c) > 1e-3) turned = true;
          k *= Math.hypot(m.a, m.b);
        }
        if (cs.scale && cs.scale !== "none") k *= parseFloat(cs.scale.split(" ")[0]);
      }
      return { k, turned };
    };
    const r1 = (v) => Math.round(v * 10) / 10;
    const meet = (a, b) => [Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)];
    const out = [];
    document.querySelectorAll("#out .page").forEach((pg, pi) => {
      const pb = pg.getBoundingClientRect();
      const runs = [];
      for (const root of [pg, ...(pg.shadowRoot ? [pg.shadowRoot] : [])]) {
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const text = n.textContent;
          if (!text.trim()) continue;
          const el = n.parentElement;
          if (!el || el.closest("style, script, defs, symbol, title, desc")) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) === 0) continue;
          let px;
          let turned = false;
          if (el instanceof SVGElement) {
            const m = el.getScreenCTM();
            if (!m) continue;
            // a turned or mirrored run: its box is not its ink
            if (Math.abs(m.b) > 1e-3 || Math.abs(m.c) > 1e-3 || m.a < 0 || m.d < 0) turned = true;
            px = parseFloat(cs.fontSize) * Math.hypot(m.a, m.b);
            if (el.closest("[transform*='rotate'], [style*='rotate']")) turned = true;
          } else {
            const s = htmlScale(el);
            px = parseFloat(cs.fontSize) * s.k;
            turned = s.turned;
          }
          if (turned || !px) continue;
          const upper = cs.textTransform === "uppercase";
          const face = (size) => `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`;
          const font = face(px);
          ctx.font = font;
          const mt = ctx.measureText((upper ? text.toUpperCase() : text).trim());
          const range = document.createRange();
          range.selectNodeContents(n);
          const owner = el.closest("text") || el;
          for (const r of range.getClientRects()) {
            if (!r.width || !r.height) continue;
            // the inline box's top is the baseline less the font's ascent
            const base = r.top + mt.fontBoundingBoxAscent;
            runs.push({
              owner, node: n, font, face, upper, base, size: px / MM, top: r.top, bottom: r.bottom,
              text: text.trim().slice(0, 40),
              x0: (r.left - pb.left) / MM,
              x1: (r.right - pb.left) / MM,
              y0: (base - mt.actualBoundingBoxAscent - pb.top) / MM,
              y1: (base + mt.actualBoundingBoxDescent - pb.top) / MM,
            });
          }
        }
      }
      // a run's letters' ink boxes (only the letters on the run's own line)
      const letters = (run) => {
        if (run.letters) return run.letters;
        ctx.font = run.font;
        const range = document.createRange();
        const s = run.node.textContent;
        run.letters = [];
        for (let i = 0; i < s.length; i++) {
          const ch = s[i];
          if (!ch.trim()) continue;
          range.setStart(run.node, i);
          range.setEnd(run.node, i + 1);
          const r = range.getBoundingClientRect();
          if (!r.width || r.bottom <= run.top || r.top >= run.bottom) continue;
          const m = ctx.measureText(run.upper ? ch.toUpperCase() : ch);
          run.letters.push({
            ch: run.upper ? ch.toUpperCase() : ch, run,
            ox: (r.left - pb.left) / MM, oy: (run.base - pb.top) / MM,
            x0: (r.left - m.actualBoundingBoxLeft - pb.left) / MM,
            x1: (r.left + m.actualBoundingBoxRight - pb.left) / MM,
            y0: (run.base - m.actualBoundingBoxAscent - pb.top) / MM,
            y1: (run.base + m.actualBoundingBoxDescent - pb.top) / MM,
          });
        }
        return run.letters;
      };
      // whether two letters' glyphs really share ink inside their boxes' overlap: each drawn alone
      // at K px per mm, then the pixels both cover counted (a swash between two letters does not)
      const K = 12;
      const inked = (la, lb) => {
        const x0 = Math.max(la.x0, lb.x0), y0 = Math.max(la.y0, lb.y0);
        const w = Math.max(1, Math.ceil((Math.min(la.x1, lb.x1) - x0) * K));
        const h = Math.max(1, Math.ceil((Math.min(la.y1, lb.y1) - y0) * K));
        const alpha = (l) => {
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const g = c.getContext("2d");
          g.font = l.run.face(l.run.size * K);
          g.fillText(l.ch, (l.ox - x0) * K, (l.oy - y0) * K);
          return g.getImageData(0, 0, w, h).data;
        };
        const p = alpha(la), q = alpha(lb);
        let both = 0;
        for (let i = 3; i < p.length; i += 4) if (p[i] > 64 && q[i] > 64) both += 1;
        return both >= 4; // about 0.03 mm square of shared ink: the letters touch
      };
      if (draw) {
        for (const r of runs) {
          const d = document.createElement("div");
          d.style.cssText = `position:absolute;z-index:99;pointer-events:none;outline:1px solid rgba(255,0,0,.8);left:${r.x0}mm;top:${r.y0}mm;width:${r.x1 - r.x0}mm;height:${r.y1 - r.y0}mm`;
          if (getComputedStyle(pg).position === "static") pg.style.position = "relative";
          pg.appendChild(d);
        }
      }
      for (let i = 0; i < runs.length; i++) {
        for (let j = i + 1; j < runs.length; j++) {
          const a = runs[i];
          const b = runs[j];
          if (a.owner === b.owner) continue;
          const [x, y] = meet(a, b);
          if (!(x > tol && y > tol)) continue;
          let worst = null;
          for (const la of letters(a)) {
            for (const lb of letters(b)) {
              const [lx, ly] = meet(la, lb);
              if (lx > tol && ly > tol && (!worst || lx * ly > worst.x * worst.y) && inked(la, lb)) worst = { x: lx, y: ly, at: [Math.max(la.x0, lb.x0), Math.max(la.y0, lb.y0)] };
            }
          }
          if (!worst) continue;
          const near = Math.abs(a.x0 - b.x0) < 1 && Math.abs(a.y0 - b.y0) < 1;
          // em: the overlap's height in the smaller text's font size
          const em = Math.round((worst.y / Math.min(a.size, b.size)) * 100) / 100;
          out.push({ page: pi + 1, a: a.text, b: b.text, x: r1(worst.x), y: r1(worst.y), em, near, at: worst.at.map(r1) });
        }
      }
    });
    return out;
  }, { tol, draw });
}
