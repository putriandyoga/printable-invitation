// Pure ES module: usable from Node and the browser.
// Die-less cut shapes of the photo-shoot props (keepsake-props.html): SVG path data and the
// coloured "piece" (fill + 1.5 mm same-colour bleed + thin cut line). Numbers copied verbatim.
export const CUT = "#b9aa9a"; // thin cut line around every piece

export const f = (n) => Math.round(n * 100) / 100;

// a coloured piece: fill + 1.5 mm bleed (same colour) + thin cut line on the real edge
export function piece(d, fill, cut = CUT) {
  return (
    '<path d="' + d + '" fill="' + fill + '" stroke="' + fill + '" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="' + d + '" fill="none" stroke="' + cut + '" stroke-width=".15"/>'
  );
}

export function inset(path, fill, stroke, w, dash) {
  return '<path d="' + path + '" fill="' + (fill || "none") + '"' +
    (stroke ? ' stroke="' + stroke + '" stroke-width="' + w + '"' : "") +
    (dash ? ' stroke-dasharray="' + dash + '"' : "") + "/>";
}

// rectangle with concave (scooped) corners
export function notch(x, y, w, h, r) {
  return (
    "M" + f(x + r) + " " + y + "H" + f(x + w - r) +
    "A" + r + " " + r + " 0 0 0 " + f(x + w) + " " + f(y + r) +
    "V" + f(y + h - r) + "A" + r + " " + r + " 0 0 0 " + f(x + w - r) + " " + f(y + h) +
    "H" + f(x + r) + "A" + r + " " + r + " 0 0 0 " + x + " " + f(y + h - r) +
    "V" + f(y + r) + "A" + r + " " + r + " 0 0 0 " + f(x + r) + " " + y + "Z"
  );
}

// arch-topped card with small shoulders and scooped bottom corners
export function arch(x, y, w, h) {
  const r = 6;
  const sh = 30; // where the shoulders start
  const cx = x + w / 2;
  return (
    "M" + x + " " + f(y + h - r) +
    "A" + r + " " + r + " 0 0 1 " + f(x + r) + " " + f(y + h) +
    "H" + f(x + w - r) + "A" + r + " " + r + " 0 0 1 " + f(x + w) + " " + f(y + h - r) +
    "V" + f(y + sh) +
    "A5 5 0 0 1 " + f(x + w - 5) + " " + f(y + sh - 5) +
    "C" + f(x + w - 5) + " " + f(y + 8) + " " + f(cx + w * 0.22) + " " + y + " " + f(cx) + " " + y +
    "C" + f(cx - w * 0.22) + " " + y + " " + f(x + 5) + " " + f(y + 8) + " " + f(x + 5) + " " + f(y + sh - 5) +
    "A5 5 0 0 1 " + x + " " + f(y + sh) + "Z"
  );
}

// ribbon with notched (swallow-tail) ends; k = notch depth (6 on this page)
export function ribbonPath(x, y, w, h, k = 6) {
  return "M" + x + " " + y + "H" + f(x + w) + "L" + f(x + w - k) + " " + f(y + h / 2) + "L" + f(x + w) + " " + f(y + h) +
    "H" + x + "L" + f(x + k) + " " + f(y + h / 2) + "Z";
}

export function ellipse(cx, cy, rx, ry) {
  return "M" + f(cx - rx) + " " + cy + "A" + rx + " " + ry + " 0 1 0 " + f(cx + rx) + " " + cy +
    "A" + rx + " " + ry + " 0 1 0 " + f(cx - rx) + " " + cy + "Z";
}

export function wavyCircle(cx, cy, r, n, amp) {
  let d = "";
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const rr = r + amp * Math.sin(a * n) + amp * 0.6 * Math.sin(a * (n - 3) + 1.3);
    d += (i ? "L" : "M") + f(cx + rr * Math.cos(a)) + " " + f(cy + rr * Math.sin(a));
  }
  return d + "Z";
}

const sfAt = (cx, cy, d) => '<use href="#sf" x="' + f(cx - d / 2) + '" y="' + f(cy - d / 2) + '" width="' + d + '" height="' + d + '"/>';

// envelope liner: sunflowers, daisies, leaves and gold dots scattered on a full 210 x 297 page,
// from the page's seeded generator (seed 27). Needs the #sf, #dz and #leaf symbols.
export function liner({ bg = "#6A2420", gold = "#D9A441", seed = 27 } = {}) {
  let s = '<rect x="0" y="0" width="210" height="297" fill="' + bg + '"/>';
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const leafAt = (x, y, d, ang) => {
    const lw = d * 0.75;
    const lh = lw * 0.7;
    const lx = x + Math.cos(ang) * d * 0.55;
    const ly = y + Math.sin(ang) * d * 0.55;
    return '<use href="#leaf" x="' + f(lx - lw / 2) + '" y="' + f(ly - lh / 2) + '" width="' + f(lw) + '" height="' + f(lh) +
      '" transform="rotate(' + Math.round((ang * 180) / Math.PI) + " " + f(lx) + " " + f(ly) + ')"/>';
  };
  for (let r = 0; r < 12; r++) {
    for (let c = 0; c < 8; c++) {
      const x = c * 28 + (r % 2 ? 14 : 0) + (rnd() - 0.5) * 9;
      const y = r * 26 + 4 + (rnd() - 0.5) * 9;
      const k = rnd();
      if (k < 0.5) {
        const d = 10 + rnd() * 9;
        const ang = rnd() * Math.PI * 2;
        s += leafAt(x, y, d, ang);
        if (rnd() < 0.5) s += leafAt(x, y, d, ang + 2.2 + rnd());
        s += sfAt(x, y, d);
      } else if (k < 0.72) {
        s += '<use href="#dz" x="' + f(x - 3.2) + '" y="' + f(y - 3.2) + '" width="6.4" height="6.4"/>';
      } else if (k < 0.86) {
        s += leafAt(x, y, 8, rnd() * Math.PI * 2);
      } else {
        s += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r=".9" fill="' + gold + '" opacity=".8"/>';
      }
    }
  }
  return s;
}
