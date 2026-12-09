// Pure ES module: usable from Node and the browser.
// Sunflower drawing helpers, moved from collection/keepsake-print.html (all units mm).
// No module-level mutable state: anything that depended on the old PLAIN global
// takes `plain` as an argument; photo clip ids come from the caller's counter.

export const K = {
  mah: "#542B2B",
  bur: "#713B37",
  sun: "#D9A441",
  mus: "#C69A50",
  ivo: "#F5EFE3",
  ant: "#B69A68",
  ink: "#382722",
  lg: "#E6D3A3", // light gold line on dark paper
};
export const SERIF = "Cormorant Garamond";
export const SCRIPT = "Pinyon Script";

export function r(n) {
  return Math.round(n * 100) / 100;
}
export function esc(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
}
export function rng(seed) {
  return function () {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}


/* ---------- text ---------- */
export function tx(x, y, s, o) {
  o = o || {};
  return (
    '<text x="' + r(x) + '" y="' + r(y) + '" font-family="' + (o.f === "s" ? SCRIPT : SERIF) + '" font-size="' + (o.s || 3.5) + '"' +
    (o.w ? ' font-weight="' + o.w + '"' : "") +
    (o.it ? ' font-style="italic"' : "") +
    ' text-anchor="' + (o.a || "middle") + '" fill="' + (o.c || K.ink) + '"' +
    (o.ls ? ' letter-spacing="' + o.ls + '"' : "") +
    (o.op ? ' opacity="' + o.op + '"' : "") +
    (o.rot ? ' transform="rotate(' + o.rot + " " + r(x) + " " + r(y) + ')"' : "") +
    ">" + s + "</text>"
  );
}

/* ---------- shapes (all in mm) ---------- */
export function rr(x, y, w, h, c) {
  if (!c) return "M" + x + " " + y + "H" + r(x + w) + "V" + r(y + h) + "H" + x + "Z";
  return "M" + r(x + c) + " " + y + "H" + r(x + w - c) + "A" + c + " " + c + " 0 0 1 " + r(x + w) + " " + r(y + c) + "V" + r(y + h - c) + "A" + c + " " + c + " 0 0 1 " + r(x + w - c) + " " + r(y + h) + "H" + r(x + c) + "A" + c + " " + c + " 0 0 1 " + x + " " + r(y + h - c) + "V" + r(y + c) + "A" + c + " " + c + " 0 0 1 " + r(x + c) + " " + y + "Z";
}
export function arch(x, y, w, h, c) {
  var a = w / 2;
  c = c || 0.01;
  return "M" + x + " " + r(y + h - c) + "V" + r(y + a) + "A" + r(a) + " " + r(a) + " 0 0 1 " + r(x + w) + " " + r(y + a) + "V" + r(y + h - c) + "A" + c + " " + c + " 0 0 1 " + r(x + w - c) + " " + r(y + h) + "H" + r(x + c) + "A" + c + " " + c + " 0 0 1 " + x + " " + r(y + h - c) + "Z";
}
export function scallop(x, y, w, h, s) {
  var nx = Math.round(w / (2 * s)),
    ny = Math.round(h / (2 * s)),
    sx = w / nx,
    sy = h / ny,
    d = "M" + x + " " + y,
    i;
  for (i = 1; i <= nx; i++) d += "A" + r(sx / 2) + " " + r(sx / 2) + " 0 0 1 " + r(x + i * sx) + " " + y;
  for (i = 1; i <= ny; i++) d += "A" + r(sy / 2) + " " + r(sy / 2) + " 0 0 1 " + r(x + w) + " " + r(y + i * sy);
  for (i = nx - 1; i >= 0; i--) d += "A" + r(sx / 2) + " " + r(sx / 2) + " 0 0 1 " + r(x + i * sx) + " " + r(y + h);
  for (i = ny - 1; i >= 0; i--) d += "A" + r(sy / 2) + " " + r(sy / 2) + " 0 0 1 " + x + " " + r(y + i * sy);
  return d + "Z";
}
export function label(x, y, w, h, c) {
  return "M" + r(x + c) + " " + y + "H" + r(x + w - c) + "A" + c + " " + c + " 0 0 0 " + r(x + w) + " " + r(y + c) + "V" + r(y + h - c) + "A" + c + " " + c + " 0 0 0 " + r(x + w - c) + " " + r(y + h) + "H" + r(x + c) + "A" + c + " " + c + " 0 0 0 " + x + " " + r(y + h - c) + "V" + r(y + c) + "A" + c + " " + c + " 0 0 0 " + r(x + c) + " " + y + "Z";
}
export function bookmarkShape(w, h, v) {
  return "M0 3A3 3 0 0 1 3 0H" + (w - 3) + "A3 3 0 0 1 " + w + " 3V" + h + "L" + r(w / 2) + " " + (h - v) + "L0 " + h + "Z";
}
export function tagShape(w, h, c) {
  return "M" + c + " 0H" + (w - c) + "L" + w + " " + c + "V" + (h - 2) + "A2 2 0 0 1 " + (w - 2) + " " + h + "H2A2 2 0 0 1 0 " + (h - 2) + "V" + c + "Z";
}
export function ellipseP(cx, cy, rx, ry) {
  return "M" + r(cx - rx) + " " + cy + "A" + rx + " " + ry + " 0 1 0 " + r(cx + rx) + " " + cy + "A" + rx + " " + ry + " 0 1 0 " + r(cx - rx) + " " + cy + "Z";
}
export function petalDie(cx, cy, R, Rv, n) {
  var d = "",
    i;
  for (i = 0; i < n; i++) {
    var a0 = ((i - 0.5) / n) * Math.PI * 2,
      a1 = ((i + 0.5) / n) * Math.PI * 2,
      am = (i / n) * Math.PI * 2,
      p0 = [cx + Rv * Math.cos(a0), cy + Rv * Math.sin(a0)],
      p1 = [cx + Rv * Math.cos(a1), cy + Rv * Math.sin(a1)],
      c0 = [cx + R * 1.02 * Math.cos(am - 0.09), cy + R * 1.02 * Math.sin(am - 0.09)],
      c1 = [cx + R * 1.02 * Math.cos(am + 0.09), cy + R * 1.02 * Math.sin(am + 0.09)];
    d += (i ? "" : "M" + r(p0[0]) + " " + r(p0[1])) + "C" + r(c0[0]) + " " + r(c0[1]) + " " + r(c1[0]) + " " + r(c1[1]) + " " + r(p1[0]) + " " + r(p1[1]);
  }
  return d + "Z";
}
export function wavyOval(cx, cy, rx, ry, n, amp) {
  var d = "";
  for (var i = 0; i <= 240; i++) {
    var a = (i / 240) * Math.PI * 2,
      k = 1 + amp * Math.abs(Math.sin((a * n) / 2));
    d += (i ? "L" : "M") + r(cx + rx * k * Math.cos(a)) + " " + r(cy + ry * k * Math.sin(a));
  }
  return d + "Z";
}
export function deckle(w, h, seed) {
  var R = rng(seed),
    d = "M0 1.5A1.5 1.5 0 0 1 1.5 0H" + (w - 1.2),
    y;
  for (y = 0.8; y < h; y += 0.7) d += "L" + r(w - 0.2 - R() * 1.1) + " " + r(y);
  return d + "L" + (w - 1) + " " + h + "H1.5A1.5 1.5 0 0 1 0 " + (h - 1.5) + "Z";
}

/* ---------- paper & finishes ---------- */
function dark(fill) {
  return fill === K.mah || fill === K.bur || fill === "#4A2424";
}
// plain: real paper, no simulated grain or texture (what prints)
export function paper(d, fill, tex, plain) {
  if (plain) return '<path d="' + d + '" fill="' + fill + '"/>';
  var s = '<path d="' + d + '" fill="' + fill + '" filter="url(#' + (dark(fill) ? "grainD" : "grain") + ')"/>';
  if (tex === "linen") s += '<path d="' + d + '" fill="url(#linen)"/>';
  if (tex === "laid") s += '<path d="' + d + '" fill="url(#laid)"/>';
  s += '<path d="' + d + '" fill="none" stroke="' + (dark(fill) ? "#2A1414" : "#CBBBA2") + '" stroke-width=".18" opacity=".7"/>';
  return s;
}
export function foilLine(d, w) {
  return '<path d="' + d + '" fill="none" stroke="url(#foil)" stroke-width="' + (w || 0.35) + '"/>';
}
export function deboss(d, w, plain) {
  w = w || 0.35;
  if (plain) return '<path d="' + d + '" fill="none" stroke="' + K.ant + '" stroke-width=".2"/>';
  return (
    '<path d="' + d + '" fill="none" stroke="#FFFDF8" stroke-width="' + w + '" opacity=".9" transform="translate(.16 .16)"/>' +
    '<path d="' + d + '" fill="none" stroke="#7B6248" stroke-width="' + w + '" opacity=".38" transform="translate(-.12 -.12)"/>'
  );
}
export function line(d, c, w, dash, op) {
  return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + (op ? ' opacity="' + op + '"' : "") + ' stroke-linecap="round"/>';
}

/* ---------- engraved botanicals (symbols) ---------- */
// head: wash = hand-coloured gold; paint = line paint ("currentColor" or foil); fill = paper colour behind lines
function headSymbol(id, o) {
  var R = rng(o.seed || 11),
    sw = o.sw,
    paint = o.paint || "currentColor",
    pf = o.wash ? "url(#petalW)" : o.fill,
    s = '<symbol id="' + id + '" viewBox="-50 -50 100 100" overflow="visible">',
    i;
  function petal(ang, r0, L, w, back) {
    var c = (R() - 0.5) * 3.4,
      p =
        "M" + r(-w * 0.32) + " " + -r0 +
        "C" + r(-w * 0.8) + " " + r(-r0 - L * 0.3) + " " + r(-w * 0.62 + c) + " " + r(-r0 - L * 0.82) + " " + r(c) + " " + r(-r0 - L) +
        "C" + r(w * 0.62 + c) + " " + r(-r0 - L * 0.82) + " " + r(w * 0.8) + " " + r(-r0 - L * 0.3) + " " + r(w * 0.32) + " " + -r0 + "Z",
      g = '<g transform="rotate(' + r(ang) + ')">';
    g += '<path d="' + p + '" fill="' + pf + '"/>';
    g += '<path d="' + p + '" fill="none" stroke="' + paint + '" stroke-width="' + sw + '"/>';
    g += '<path d="M0 ' + r(-r0 - 1.5) + "Q" + r(c * 0.4) + " " + r(-r0 - L * 0.5) + " " + r(c * 0.75) + " " + r(-r0 - L * 0.8) + '" fill="none" stroke="' + paint + '" stroke-width="' + r(sw * 0.7) + '"/>';
    if (o.detail) {
      g += '<path d="M' + r(-w * 0.2) + " " + r(-r0 - 2) + "Q" + r(-w * 0.32 + c * 0.3) + " " + r(-r0 - L * 0.45) + " " + r(-w * 0.12 + c * 0.6) + " " + r(-r0 - L * 0.66) + '" fill="none" stroke="' + paint + '" stroke-width="' + r(sw * 0.55) + '"/>';
      g += '<path d="M' + r(w * 0.2) + " " + r(-r0 - 2) + "Q" + r(w * 0.32 + c * 0.3) + " " + r(-r0 - L * 0.45) + " " + r(w * 0.12 + c * 0.6) + " " + r(-r0 - L * 0.66) + '" fill="none" stroke="' + paint + '" stroke-width="' + r(sw * 0.55) + '"/>';
      if (back) {
        for (var k = 0; k < 3; k++)
          g += '<path d="M' + r(-w * 0.34 + k * 0.9) + " " + r(-r0 - 1 - k * 0.4) + "l" + r(0.3) + " " + r(-L * 0.22 + k) + '" fill="none" stroke="' + paint + '" stroke-width="' + r(sw * 0.5) + '"/>';
      }
    }
    return g + "</g>";
  }
  var nb = o.n || 21;
  for (i = 0; i < nb; i++) s += petal((i * 360) / nb + (R() - 0.5) * 5, 14.5, 31 + (R() - 0.5) * 6, 7.2, true);
  for (i = 0; i < nb; i++) s += petal(((i + 0.5) * 360) / nb + (R() - 0.5) * 5, 13.5, 26 + (R() - 0.5) * 6, 6.4, false);
  // disc
  s += '<circle r="16.2" fill="' + (o.wash ? "url(#discW)" : o.fill) + '" stroke="' + paint + '" stroke-width="' + sw + '"/>';
  for (i = 0; i < 48; i++) {
    var a = (i / 48) * Math.PI * 2;
    s += '<path d="M' + r(16.2 * Math.cos(a)) + " " + r(16.2 * Math.sin(a)) + "L" + r(18 * Math.cos(a + 0.03)) + " " + r(18 * Math.sin(a + 0.03)) + '" stroke="' + paint + '" stroke-width="' + r(sw * 0.6) + '"/>';
  }
  var N = o.florets || 170,
    fc = o.wash ? "#E9C77C" : paint;
  for (i = 1; i <= N; i++) {
    var rr0 = 14.6 * Math.sqrt(i / N),
      an = i * 2.39996;
    s += '<circle cx="' + r(rr0 * Math.cos(an)) + '" cy="' + r(rr0 * Math.sin(an)) + '" r="' + r(0.28 + 0.5 * (rr0 / 14.6)) + '" fill="' + fc + '"' + (o.wash ? ' opacity="' + r(0.45 + 0.5 * (rr0 / 14.6)) + '"' : "") + "/>";
  }
  return s + "</symbol>";
}
// leaf pointing right, viewBox 0 0 60 30
function leafSymbol(id, o) {
  var paint = o.paint || "currentColor",
    sw = o.sw,
    out = "M1 15C9 4 27 0 59 13C31 30 11 28 1 15Z",
    s = '<symbol id="' + id + '" viewBox="0 0 60 30" overflow="visible">';
  s += '<path d="' + out + '" fill="' + o.fill + '" stroke="' + paint + '" stroke-width="' + sw + '"/>';
  s += '<path d="M2 15Q30 15 58 13" fill="none" stroke="' + paint + '" stroke-width="' + r(sw * 0.8) + '"/>';
  for (var i = 0; i < 6; i++) {
    var x = 8 + i * 8;
    s += '<path d="M' + x + " " + r(15 - x * 0.03) + "Q" + (x + 4) + " " + r(10 - i * 0.2) + " " + (x + 9) + " " + r(6.2 + i * 0.5) + '" fill="none" stroke="' + paint + '" stroke-width="' + r(sw * 0.6) + '"/>';
    s += '<path d="M' + x + " " + r(15 - x * 0.03) + "Q" + (x + 4) + " " + r(20 + i * 0.1) + " " + (x + 8) + " " + r(24 - i * 0.6) + '" fill="none" stroke="' + paint + '" stroke-width="' + r(sw * 0.6) + '"/>';
  }
  if (o.detail) for (var j = 0; j < 14; j++) s += '<path d="M' + (8 + j * 3.2) + " " + r(18 + Math.sin(j / 4) * 1.2) + "l1.6 " + r(5 - Math.abs(7 - j) * 0.45) + '" stroke="' + paint + '" stroke-width="' + r(sw * 0.45) + '"/>';
  return s + "</symbol>";
}
// closed bud, viewBox -20 -20 40 40
function budSymbol(id, o) {
  var paint = o.paint || "currentColor",
    sw = o.sw,
    s = '<symbol id="' + id + '" viewBox="-20 -20 40 40" overflow="visible">';
  for (var i = 0; i < 5; i++) s += '<path d="M' + (-6 + i * 3) + ' -6Q' + (-5 + i * 2.5) + " -15 " + (-2.5 + i * 1.3) + ' -17Q' + (-1 + i * 1.6) + ' -12 ' + (-3 + i * 3) + ' -6Z" fill="' + (o.wash ? "#E1B45E" : o.fill) + '" stroke="' + paint + '" stroke-width="' + sw + '"/>';
  s += '<path d="M-9 -4C-9 6 9 6 9 -4C6 -8 -6 -8 -9 -4Z" fill="' + o.fill + '" stroke="' + paint + '" stroke-width="' + sw + '"/>';
  for (var j = 0; j < 7; j++) s += '<path d="M' + (-8 + j * 2.6) + ' -3Q' + (-7 + j * 2.3) + " 4 " + (-6 + j * 2) + ' 6" fill="none" stroke="' + paint + '" stroke-width="' + r(sw * 0.6) + '"/>';
  return s + '<path d="M0 5V20" stroke="' + paint + '" stroke-width="' + sw + '"/></symbol>';
}

// The <defs> every sheet carries: foil gradients, botanical symbols, the liner pattern.
export function buildDefs() {
  var foilStops =
    '<stop offset="0" stop-color="#8F6E3E"/><stop offset=".22" stop-color="#D8BE84"/><stop offset=".42" stop-color="#B69A68"/><stop offset=".6" stop-color="#F1E1B0"/><stop offset=".8" stop-color="#A4834F"/><stop offset="1" stop-color="#CDB077"/>';
  var s =
    '<linearGradient id="foil" x1="0" y1="0" x2="1" y2="1">' + foilStops + "</linearGradient>" +
    '<linearGradient id="foilU" gradientUnits="userSpaceOnUse" x1="-50" y1="-50" x2="50" y2="50">' + foilStops + "</linearGradient>" +
    '<linearGradient id="foilL" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="60" y2="30">' + foilStops + "</linearGradient>" +
    '<radialGradient id="petalW" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="50"><stop offset=".26" stop-color="#9C6127"/><stop offset=".42" stop-color="#C98E36"/><stop offset=".7" stop-color="#DDAA4E"/><stop offset="1" stop-color="#EBCB86"/></radialGradient>' +
    '<radialGradient id="discW" gradientUnits="userSpaceOnUse" cx="-4" cy="-5" r="18"><stop offset="0" stop-color="#7A4A2C"/><stop offset="1" stop-color="#3A2018"/></radialGradient>' +
    '<radialGradient id="wax" cx=".38" cy=".34" r=".72"><stop offset="0" stop-color="#EBC777"/><stop offset=".45" stop-color="#CF9A3E"/><stop offset=".85" stop-color="#A06E24"/><stop offset="1" stop-color="#7E5419"/></radialGradient>' +
    '<radialGradient id="waxIn" cx=".6" cy=".62" r=".7"><stop offset="0" stop-color="#D9A64B"/><stop offset="1" stop-color="#A97425"/></radialGradient>' +
    '<linearGradient id="satin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B99A68"/><stop offset=".35" stop-color="#F3E3BE"/><stop offset=".55" stop-color="#D9C08E"/><stop offset="1" stop-color="#A88A58"/></linearGradient>' +
    '<linearGradient id="fold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' +
    '<linearGradient id="pocket" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' +
    '<filter id="grain" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">' +
    '<feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="7" result="n"/>' +
    '<feColorMatrix in="n" type="matrix" values="0 0 0 0 .32  0 0 0 0 .24  0 0 0 0 .18  .42 0 0 0 -.21" result="d"/>' +
    '<feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="3" result="m"/>' +
    '<feColorMatrix in="m" type="matrix" values="0 0 0 0 .55  0 0 0 0 .44  0 0 0 0 .32  .14 0 0 0 -.05" result="mm"/>' +
    '<feMerge result="t"><feMergeNode in="mm"/><feMergeNode in="d"/></feMerge>' +
    '<feComposite in="t" in2="SourceAlpha" operator="in" result="tt"/>' +
    '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="tt"/></feMerge></filter>' +
    '<filter id="grainD" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">' +
    '<feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="9" result="n"/>' +
    '<feColorMatrix in="n" type="matrix" values="0 0 0 0 .85  0 0 0 0 .7  0 0 0 0 .62  .28 0 0 0 -.15" result="d"/>' +
    '<feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="2" seed="5" result="m"/>' +
    '<feColorMatrix in="m" type="matrix" values="0 0 0 0 .12  0 0 0 0 .05  0 0 0 0 .05  .16 0 0 0 -.06" result="mm"/>' +
    '<feMerge result="t"><feMergeNode in="mm"/><feMergeNode in="d"/></feMerge>' +
    '<feComposite in="t" in2="SourceAlpha" operator="in" result="tt"/>' +
    '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="tt"/></feMerge></filter>' +
    '<filter id="lift" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx=".8" dy="1.4" stdDeviation="1.4" flood-color="#1E0D0D" flood-opacity=".35"/></filter>' +
    '<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".9"/></filter>' +
    '<pattern id="linen" patternUnits="userSpaceOnUse" width=".7" height=".7"><path d="M0 .1H.7M.1 0V.7" stroke="#6E5A45" stroke-width=".08" opacity=".22"/></pattern>' +
    '<pattern id="laid" patternUnits="userSpaceOnUse" width="24" height=".9"><path d="M0 .45H24" stroke="#7A6650" stroke-width=".07" opacity=".22"/><path d="M12 0V.9" stroke="#7A6650" stroke-width=".12" opacity=".14"/></pattern>';
  // sunflower heads
  s += headSymbol("hW", { wash: true, sw: 0.45, detail: true, paint: K.ink });
  s += headSymbol("hWs", { wash: true, sw: 0.8, paint: K.ink, florets: 90 });
  s += headSymbol("hWf", { wash: true, sw: 0.5, detail: true, paint: "url(#foilU)", seed: 23 });
  s += headSymbol("hI", { fill: K.ivo, sw: 0.5, detail: true });
  s += headSymbol("hIs", { fill: K.ivo, sw: 0.9, florets: 80, seed: 5 });
  s += headSymbol("hMf", { fill: K.mah, sw: 0.6, detail: true, paint: "url(#foilU)", seed: 31 });
  s += headSymbol("hMfs", { fill: K.mah, sw: 1, florets: 70, paint: "url(#foilU)", seed: 17 });
  s += headSymbol("hBs", { fill: K.bur, sw: 1, florets: 70, paint: K.lg, seed: 19 });
  // leaves and buds
  s += leafSymbol("lI", { fill: K.ivo, sw: 0.5, detail: true });
  s += leafSymbol("lIs", { fill: K.ivo, sw: 0.9 });
  s += leafSymbol("lMf", { fill: K.mah, sw: 0.55, detail: true, paint: "url(#foilL)" });
  s += leafSymbol("lMfs", { fill: K.mah, sw: 0.9, paint: "url(#foilL)" });
  s += budSymbol("bW", { wash: true, fill: K.ivo, sw: 0.6 });
  s += budSymbol("bMf", { wash: true, fill: K.mah, sw: 0.7, paint: "url(#foilU)" });
  // envelope liner pattern
  s += '<pattern id="liner" patternUnits="userSpaceOnUse" width="26" height="24"><rect width="26" height="24" fill="#F3EBDC"/>' +
    '<g color="#A9793A">' +
    '<use href="#hIs" x="1" y="1" width="10" height="10" transform="rotate(12 6 6)"/>' +
    '<use href="#lIs" x="10" y="8" width="8" height="4" transform="rotate(-30 14 10)"/>' +
    '<use href="#hIs" x="15" y="13" width="7" height="7"/>' +
    '<use href="#lIs" x="2" y="16" width="7" height="3.5" transform="rotate(25 5.5 17.75)"/>' +
    '<use href="#bW" x="20" y="1" width="5" height="5"/>' +
    '</g><circle cx="12" cy="21" r=".35" fill="#B4894A"/></pattern>';
  return "<defs>" + s + "</defs>";
}

/* ---------- placing botanicals ---------- */
export function use(id, cx, cy, size, o) {
  o = o || {};
  var h = /^l/.test(id) ? size / 2 : size;
  return (
    '<use href="#' + id + '" x="' + r(-size / 2) + '" y="' + r(-h / 2) + '" width="' + size + '" height="' + r(h) + '"' +
    ' transform="translate(' + r(cx) + " " + r(cy) + ")" + (o.rot ? " rotate(" + o.rot + ")" : "") + (o.sx || o.sy ? " scale(" + (o.sx || 1) + " " + (o.sy || 1) + ")" : "") + '"' +
    (o.c ? ' color="' + o.c + '"' : "") + "/>"
  );
}
// a short sprig: stem, two leaves, one head, optional bud
export function sprig(x, y, s, rot, o) {
  o = o || {};
  var c = o.c || K.ink,
    head = o.head || "hW",
    lf = o.leaf || "lI",
    g = '<g transform="translate(' + r(x) + " " + r(y) + ") rotate(" + (rot || 0) + ") scale(" + s + ')" color="' + c + '">';
  g += '<path d="M0 0C-2 -14 1 -26 0 -38" fill="none" stroke="' + (o.paint || c) + '" stroke-width=".7"/>';
  g += '<path d="M1.2 0C-.6 -14 2.2 -26 1.2 -38" fill="none" stroke="' + (o.paint || c) + '" stroke-width=".4"/>';
  g += use(lf, -13, -16, 28, { rot: 200 });
  g += use(lf, 13, -24, 26, { rot: -24 });
  if (o.bud !== false) g += '<path d="M.6 -28Q8 -32 13 -42" fill="none" stroke="' + (o.paint || c) + '" stroke-width=".55"/>' + use(o.budId || "bW", 13.5, -47, 12, { rot: 22 });
  g += use(head, 0, -50, 34, { sy: o.turn || 1 });
  return g + "</g>";
}
export function divider(cx, y, half, c, head) {
  return line("M" + r(cx - half) + " " + y + "H" + r(cx - 4), c, 0.22) + line("M" + r(cx + 4) + " " + y + "H" + r(cx + half), c, 0.22) + use(head || "hWs", cx, y, 6);
}
// ini: the couple's initials, [bride, groom], already escaped
export function monoPY(cx, cy, size, fill, stroke, ini) {
  return (
    '<g font-family="' + SCRIPT + '" font-size="' + size + '" fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + r(size * 0.006) + '"' : "") + ">" +
    '<text x="' + r(cx - size * 0.2) + '" y="' + r(cy + size * 0.05) + '" text-anchor="middle">' + ini[0] + '</text>' +
    '<text x="' + r(cx + size * 0.18) + '" y="' + r(cy + size * 0.3) + '" text-anchor="middle">' + ini[1] + '</text></g>'
  );
}

export function icon(name, x, y, c) {
  var g = '<g fill="none" stroke="' + c + '" stroke-width=".32" stroke-linecap="round" stroke-linejoin="round">';
  if (name === 0) g += '<circle cx="' + (x - 1) + '" cy="' + (y + 0.6) + '" r="1.7"/><circle cx="' + (x + 1) + '" cy="' + (y + 0.6) + '" r="1.7"/><path d="M' + (x + 1) + " " + (y - 1.1) + "l-.7 -.8 .7 -.7 .7 .7Z" + '"/>';
  if (name === 1) g += "</g>" + use("hWs", x, y, 6.6) + '<g fill="none">';
  if (name === 2) g += '<path d="' + rr(x - 2.8, y - 1.6, 5.6, 3.8, 0.6) + '"/><circle cx="' + x + '" cy="' + (y + 0.3) + '" r="1.1"/><path d="M' + (x - 1) + " " + (y - 1.6) + "l.5 -.8h1l.5 .8" + '"/>';
  if (name === 3) g += '<circle cx="' + x + '" cy="' + y + '" r="2.1"/><circle cx="' + x + '" cy="' + y + '" r="1.3"/><path d="M' + (x - 3.2) + " " + (y - 2) + "v4M" + (x + 3.2) + " " + (y - 1.2) + "v3.2" + '"/><ellipse cx="' + (x + 3.2) + '" cy="' + (y - 1.6) + '" rx=".45" ry=".7"/>';
  if (name === 4) g += '<path d="M' + (x + 0.8) + " " + (y - 2.4) + "A2.6 2.6 0 1 0 " + (x + 0.8) + " " + (y + 2.4) + "A2 2 0 1 1 " + (x + 0.8) + " " + (y - 2.4) + 'Z"/><path d="M' + (x + 2) + " " + (y - 1.6) + "l.3 .6 .6 .1 -.45 .4 .1 .6 -.55 -.3 -.55 .3 .1 -.6 -.45 -.4 .6 -.1Z" + '"/>';
  return g + "</g>";
}
export function wreath(cx, cy, R, leaf, head, arcFrom, arcTo, count) {
  var s = "";
  for (var i = 0; i < count; i++) {
    var a = arcFrom + ((arcTo - arcFrom) * i) / (count - 1),
      rad = (a * Math.PI) / 180,
      out = i % 2 ? 2.4 : -2.4;
    s += use(leaf, cx + (R + out) * Math.cos(rad), cy + (R + out) * Math.sin(rad), 9, { rot: r(a + 90 + (i % 2 ? 28 : -28)) });
  }
  return s;
}
export function vine(x, y0, y1, c) {
  var s = '<path d="M' + x + " " + y0;
  for (var y = y0; y < y1; y += 12) s += "Q" + (x + (((y - y0) / 12) % 2 ? -2 : 2)) + " " + (y + 6) + " " + x + " " + Math.min(y + 12, y1);
  s += '" fill="none" stroke="' + c + '" stroke-width=".25"/>';
  for (var k = 0, yy = y0 + 6; yy < y1 - 4; yy += 9, k++) s += use("lIs", x + (k % 2 ? -3 : 3), yy, 6, { rot: k % 2 ? 210 : -30, c: c });
  return s + use("hIs", x, y0 - 1, 6, { c: c }) + use("hIs", x, y1 + 1, 6, { c: c });
}
// wax seal stamped with the initials ini = [bride, groom], already escaped
export function seal(cx, cy, D0, seed, ini) {
  var R = rng(seed || 3), rad = D0 / 2, d = "";
  for (var i = 0; i <= 64; i++) {
    var a = (i / 64) * Math.PI * 2,
      k = rad * (1 + 0.05 * Math.sin(a * 5 + 1) + 0.035 * Math.sin(a * 9) + (R() - 0.5) * 0.04);
    d += (i ? "L" : "M") + r(cx + k * Math.cos(a)) + " " + r(cy + k * Math.sin(a));
  }
  d += "Z";
  var s = '<path d="' + d + '" fill="url(#wax)"/>';
  s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r(rad * 0.7) + '" fill="url(#waxIn)"/>';
  s += '<circle cx="' + r(cx + 0.25) + '" cy="' + r(cy + 0.25) + '" r="' + r(rad * 0.7) + '" fill="none" stroke="#F4D894" stroke-width=".35" opacity=".8"/>';
  s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r(rad * 0.7) + '" fill="none" stroke="#6E4A14" stroke-width=".35" opacity=".55"/>';
  for (var j = 0; j < 16; j++) {
    var an = (j / 16) * 360;
    s += '<g transform="translate(' + cx + " " + cy + ") rotate(" + an + ')"><path d="M0 ' + r(-rad * 0.26) + "Q" + r(rad * 0.09) + " " + r(-rad * 0.45) + " 0 " + r(-rad * 0.6) + "Q" + r(-rad * 0.09) + " " + r(-rad * 0.45) + " 0 " + r(-rad * 0.26) + 'Z" fill="none" stroke="#7A520F" stroke-width=".3" opacity=".6"/><path d="M.25 ' + r(-rad * 0.26 + 0.2) + "Q" + r(rad * 0.09 + 0.25) + " " + r(-rad * 0.45 + 0.2) + " .25 " + r(-rad * 0.6 + 0.2) + '" fill="none" stroke="#F6DB9A" stroke-width=".25" opacity=".7"/></g>';
  }
  s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r(rad * 0.24) + '" fill="#B98430" stroke="#6E4A14" stroke-width=".3" opacity=".9"/>';
  s += '<text x="' + r(cx + 0.2) + '" y="' + r(cy + rad * 0.1 + 0.2) + '" font-family="' + SCRIPT + '" font-size="' + r(rad * 0.32) + '" text-anchor="middle" fill="#F2D592">' + ini[0] + ini[1] + '</text>';
  s += '<text x="' + cx + '" y="' + r(cy + rad * 0.1) + '" font-family="' + SCRIPT + '" font-size="' + r(rad * 0.32) + '" text-anchor="middle" fill="#6E4A14">' + ini[0] + ini[1] + '</text>';
  s += '<path d="' + d + '" fill="none" stroke="#6B4612" stroke-width=".3" opacity=".5"/>';
  return s;
}

// A photo clipped to shapeD (default: the rectangle). src: an already resolved URL or "" for the
// placeholder; clipId: unique within the sheet (the caller counts).
export function photo(x, y, w, h, src, clipId, shapeD, plain) {
  var id = clipId,
    s = '<clipPath id="' + id + '"><path d="' + (shapeD || rr(x, y, w, h, 0)) + '"/></clipPath><g clip-path="url(#' + id + ')">';
  if (src) s += '<image href="' + esc(src) + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid slice"/>';
  else {
    s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#E4D8C4"' + (plain ? '' : ' filter="url(#grain)"') + '/>';
    s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#000" opacity=".03"/>';
    s += use("hIs", x + w / 2, y + h / 2, Math.min(w, h) * 0.42, { c: "#B8A383" });
  }
  return s + "</g>";
}
