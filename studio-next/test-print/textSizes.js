// Measures, in an open print view, every piece of text as it lands on paper: its font size in mm
// after every transform between it and the page (an SVG drawn on a grid and scaled to the paper,
// a sign turned and scaled onto its sheet, a css `scale`), and its box in mm from the page's corner.
// Used by the Sunflower fitting tests.

// Runs in the page. Returns [{ page, text, size, box: {x, y, w, h}, el }] for each visible run of text.
export async function textSizes(page) {
  return page.evaluate(() => {
    const MM = 96 / 25.4;
    const out = [];
    // the scale an HTML element's ancestors (and itself) apply: transform, scale and zoom
    const htmlScale = (el) => {
      let k = 1;
      for (let e = el; e && e.nodeType === 1; e = e.parentElement || (e.getRootNode() && e.getRootNode().host)) {
        const cs = getComputedStyle(e);
        if (cs.transform && cs.transform !== "none") {
          const m = new DOMMatrix(cs.transform);
          k *= Math.hypot(m.a, m.b);
        }
        if (cs.scale && cs.scale !== "none") k *= parseFloat(cs.scale.split(" ")[0]);
        if (cs.zoom && cs.zoom !== "1" && cs.zoom !== "normal") k *= parseFloat(cs.zoom);
      }
      return k;
    };
    document.querySelectorAll("#out .page").forEach((pg, i) => {
      const pb = pg.getBoundingClientRect();
      const roots = [pg, ...(pg.shadowRoot ? [pg.shadowRoot] : [])];
      for (const root of roots) {
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const text = n.textContent.replace(/\s+/g, " ").trim();
          if (!text) continue;
          const el = n.parentElement;
          if (!el || el.closest("style, script, defs, symbol, title, desc")) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          const r = range.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) === 0) continue;
          let px;
          if (el instanceof SVGElement) {
            const m = el.getScreenCTM();
            px = parseFloat(cs.fontSize) * (m ? Math.hypot(m.a, m.b) : 1);
          } else px = parseFloat(cs.fontSize) * htmlScale(el);
          out.push({
            page: i + 1,
            text: text.slice(0, 60),
            size: Math.round((px / MM) * 1000) / 1000,
            box: { x: (r.left - pb.left) / MM, y: (r.top - pb.top) / MM, w: r.width / MM, h: r.height / MM },
          });
        }
      }
    });
    return out;
  });
}

// 7 pt in mm: the smallest text the studio prints (2.4694 mm).
export const MIN_TEXT = (7 * 25.4) / 72;
