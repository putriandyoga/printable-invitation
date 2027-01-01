// Pure ES module: usable from Node and the browser.
// Sunflower drawing helpers (all units mm), in the style of invitation-v1.html: white paper,
// a thin sage frame with a dashed gold line inside it, flat sunflower corner bouquets with big
// sage leaves and white daisies, small butterflies, stars and hearts, and the invitation's type
// (Playfair Display names, DM Sans tracked labels, Cormorant Garamond text, Dancing Script words).
// The same code is copied into collection/keepsake-print.html and keepsake-collection.html.
// No module-level mutable state: photo clip ids come from the caller's counter.

import { MIN_MM, layLines, baselines } from "./wrap.js";
export const K = {
  paper: "#FFFFFF", // the invitation's white paper
  sun: "#F6C945",
  honey: "#D9A441", // gold: dashed frame line, script words, stars
  sage: "#A8B58A", // frame, rules
  olive: "#68794D", // small headings
  brown: "#76543A", // names
  peach: "#F5C6A5", // date underline, butterflies
  rose: "#E9A88A", // hearts
  ink: "#5E4230", // reading text
  mah: "#542B2B", // mahogany card
  cream: "#F5EFE3", // text on mahogany
  creamBg: "#FFF8E7", // envelope liner
  cut: "#9A8F84",
};
export const SERIF = "Cormorant Garamond";
export const DISPLAY = "Playfair Display";
export const UI = "DM Sans";
export const SCRIPT = "Dancing Script";
export const HAND = "Caveat";
export const SEAL = "Pinyon Script"; // only the wax seal impression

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
// capitals of an already escaped string (entities stay as they are)
export function caps(s) {
  return String(s).toUpperCase().replace(/&(AMP|LT|GT|QUOT);/g, function (m) {
    return m.toLowerCase();
  });
}
var FACE = { d: [DISPLAY, 500], u: [UI, 700], s: [SCRIPT, 700], h: [HAND, 700], seal: [SEAL, 400] };
// o: f font ("d" display, "u" ui, "s" script, "h" hand, default serif), s size, w weight, it italic,
// a anchor, c colour, ls letter-spacing, op opacity, rot, up capitals
export function tx(x, y, s, o) {
  o = o || {};
  var fc = FACE[o.f] || [SERIF, 500],
    w = o.w || fc[1];
  return (
    '<text x="' + r(x) + '" y="' + r(y) + '" font-family="' + fc[0] + '" font-size="' + r(o.s || 3.5) + '"' +
    (w !== 400 ? ' font-weight="' + w + '"' : "") +
    (o.it ? ' font-style="italic"' : "") +
    ' text-anchor="' + (o.a || "middle") + '" fill="' + (o.c || K.ink) + '" style="font-variant-numeric:lining-nums"' +
    (o.ls ? ' letter-spacing="' + o.ls + '"' : "") +
    (o.op ? ' opacity="' + o.op + '"' : "") +
    (o.rot ? ' transform="rotate(' + o.rot + " " + r(x) + " " + r(y) + ')"' : "") +
    ">" + (o.up ? caps(s) : s) + "</text>"
  );
}
// rough advance widths (in em) so long names can be made to fit without measuring
var EM = { d: 0.64, du: 0.74, u: 0.6, uu: 0.68, s: 0.42, h: 0.4, "": 0.43, it: 0.4 };
function plainLen(s) {
  return String(s).replace(/&[a-z]+;/gi, "&").length;
}
export function textW(s, o) {
  o = o || {};
  var k = EM[(o.f || "") + (o.up ? "u" : "")] || EM[o.f || ""] || 0.45;
  var n = plainLen(s);
  return n * (o.s || 3.5) * k + Math.max(0, n - 1) * (o.ls || 0);
}
// the size (<= o.s) at which s fits in maxW
export function fitS(s, maxW, o) {
  var w = textW(s, o);
  return r(w > maxW ? ((o.s || 3.5) * maxW) / w : o.s || 3.5);
}
// one line of text shrunk to fit maxW; one that would print under 7 pt breaks onto two or three
// lines instead (see wrap.js), 1.2 em apart: centred on y, or down from it (o.down). One that
// misses 7 pt by under 5 % prints at 7 pt on one line: these widths are rough estimates that run
// wide, so it still fits.
export function txFit(x, y, s, maxW, o) {
  var p = {};
  for (var k in o) p[k] = o[k];
  p.s = fitS(s, maxW, o);
  var floor = Math.min(MIN_MM, o.s || 3.5);
  if (p.s >= floor) return tx(x, y, s, p);
  if (p.s >= floor * 0.95) {
    p.s = r(Math.ceil(floor * 100) / 100);
    return tx(x, y, s, p);
  }
  var lay = layLines(s, o.s || 3.5, maxW, function (str, size) {
    var q = {};
    for (var k2 in o) q[k2] = o[k2];
    q.s = size;
    return textW(str, q);
  });
  p.s = lay.size;
  var ys = o.down
    ? lay.lines.map(function (_, i) {
        return y + i * lay.size * 1.2;
      })
    : baselines(y, lay.lines.length, lay.size * 1.2);
  return lay.lines
    .map(function (l, i) {
      return tx(x, ys[i], l, p);
    })
    .join("");
}
// split a long name into two balanced lines at a space
export function split2(s) {
  var words = String(s).split(" ");
  if (words.length < 2) return [s];
  var best = null;
  for (var i = 1; i < words.length; i++) {
    var a = words.slice(0, i).join(" "),
      b = words.slice(i).join(" "),
      d = Math.abs(plainLen(a) - plainLen(b));
    if (!best || d < best[0]) best = [d, a, b];
  }
  return [best[1], best[2]];
}
// a name in big Playfair capitals centred on (cx, cy = middle of the block); long names take two lines
export function bigName(cx, cy, name, maxW, o) {
  var one = fitS(name, maxW, o);
  if (one >= o.s * 0.7 || String(name).indexOf(" ") < 0) {
    var p = {};
    for (var k in o) p[k] = o[k];
    p.s = one;
    return tx(cx, cy + one * 0.36, name, p);
  }
  var two = split2(name),
    s2 = Math.min(o.s * 0.68, fitS(two[0], maxW, o), fitS(two[1], maxW, o)),
    q = {};
  for (var k2 in o) q[k2] = o[k2];
  q.s = r(s2);
  return tx(cx, cy - s2 * 0.2, two[0], q) + tx(cx, cy + s2 * 0.92, two[1], q);
}
// "bride & groom" on one line, or on two or three lines when one line would get too small:
// a long name is split at a space rather than shrunk below 9 pt. Returns the lines and their size.
export function coupleLines(bride, groom, maxW, o) {
  var one = bride + " &amp; " + groom, S = o.s || 3.5;
  if (fitS(one, maxW, o) >= S * 0.75) return { lines: [one], s: fitS(one, maxW, o) };
  var lines = [bride + " &amp;"];
  if (fitS(lines[0], maxW, o) < 3.4) {
    lines = split2(bride);
    lines[lines.length - 1] += " &amp;";
  }
  lines = fitS(groom, maxW, o) < 3.4 ? lines.concat(split2(groom)) : lines.concat([groom]);
  var sizeOf = function (ls) {
    var z = S * 0.9;
    ls.forEach(function (l) {
      z = Math.min(z, fitS(l, maxW, o));
    });
    return z;
  };
  // o.maxLines (3): both names on two lines would be four; one of them stays on one line instead
  // (the one that leaves the larger size), shrunk down to 7 pt and no further
  if (o.maxLines && lines.length > o.maxLines) {
    var a = [bride + " &amp;"].concat(split2(groom)),
      b = split2(bride);
    b[b.length - 1] += " &amp;";
    b = b.concat([groom]);
    lines = sizeOf(a) >= sizeOf(b) ? a : b;
  }
  var size = sizeOf(lines);
  if (o.maxLines) size = Math.max(size, Math.min(S, Math.ceil(MIN_MM * 100) / 100));
  return { lines: lines, s: r(size) };
}
// the couple's names from baseline y down, lh apart (see coupleLines)
export function couple(cx, y, bride, groom, maxW, o, lh) {
  var c = coupleLines(bride, groom, maxW, o), p = {};
  for (var k in o) p[k] = o[k];
  p.s = c.s;
  return c.lines
    .map(function (l, i) {
      return tx(cx, y + i * (lh || c.s * 1.25), l, p);
    })
    .join("");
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
export function bookmarkShape(w, h, v) {
  return "M0 3A3 3 0 0 1 3 0H" + (w - 3) + "A3 3 0 0 1 " + w + " 3V" + h + "L" + r(w / 2) + " " + (h - v) + "L0 " + h + "Z";
}
// the same outline inset by i (for frame lines inside a bookmark)
export function bookmarkInset(w, h, v, i) {
  var k = (2 * v) / w,
    q = i * Math.sqrt(1 + k * k),
    side = r(h - k * i - q);
  return "M" + i + " " + r(i + 2) + "A2 2 0 0 1 " + r(i + 2) + " " + i + "H" + r(w - i - 2) + "A2 2 0 0 1 " + r(w - i) + " " + r(i + 2) +
    "V" + side + "L" + r(w / 2) + " " + r(h - v - q) + "L" + i + " " + side + "Z";
}
export function tagShape(w, h, c) {
  return "M" + c + " 0H" + (w - c) + "L" + w + " " + c + "V" + (h - 2) + "A2 2 0 0 1 " + (w - 2) + " " + h + "H2A2 2 0 0 1 0 " + (h - 2) + "V" + c + "Z";
}
export function ellipseP(cx, cy, rx, ry) {
  return "M" + r(cx - rx) + " " + cy + "A" + rx + " " + ry + " 0 1 0 " + r(cx + rx) + " " + cy + "A" + rx + " " + ry + " 0 1 0 " + r(cx - rx) + " " + cy + "Z";
}

/* ---------- paper and lines ---------- */
// flat paper, as it prints: white, or mahogany for the special cards
export function paper(d, fill) {
  return '<path d="' + d + '" fill="' + (fill || K.paper) + '"/>';
}
export function line(d, c, w, dash, op) {
  return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + (op ? ' opacity="' + op + '"' : "") + ' stroke-linecap="round"/>';
}
// the invitation's frame: a thin sage line and a dashed gold line just inside it
// (on mahogany: a gold line and a dashed cream line). d1 outer path, d2 inner path.
export function frameLines(d1, d2, dark) {
  return (
    '<path d="' + d1 + '" fill="none" stroke="' + (dark ? K.honey : K.sage) + '" stroke-width=".35"/>' +
    '<path d="' + d2 + '" fill="none" stroke="' + (dark ? K.cream : K.honey) + '" stroke-width=".2" stroke-dasharray=".9 .7" opacity="' + (dark ? ".6" : ".85") + '"/>'
  );
}
// rectangular frame for a w x h card; inset scales with the card like the invitation's (8 mm on 148.5)
export function frame(w, h, dark, inset) {
  var i = inset || r(Math.max(4, Math.min(8, Math.min(w, h) * 0.054))),
    g = r(i * 0.3);
  return frameLines(rr(i, i, w - 2 * i, h - 2 * i, r(i * 0.38)), rr(i + g, i + g, w - 2 * (i + g), h - 2 * (i + g), r(i * 0.25)), dark);
}

/* ---------- the invitation's flat flowers (symbols) ---------- */
// sunflower: two rings of 14 petals, faint veins, seeded brown centre. viewBox -50 -50 100 100
function sunflowerSymbol() {
  var s = '<symbol id="sf" viewBox="-50 -50 100 100" overflow="visible">', i;
  s += '<g fill="#F4B731">';
  for (i = 0; i < 14; i++) s += '<ellipse cx="0" cy="-33" rx="8.2" ry="17" transform="rotate(' + r((i * 360) / 14) + ')"/>';
  s += '</g><g fill="#FFDB3D">';
  for (i = 0; i < 14; i++) s += '<ellipse cx="0" cy="-31" rx="7.6" ry="15.5" transform="rotate(' + r(((i + 0.5) * 360) / 14) + ')"/>';
  s += "</g>";
  for (i = 0; i < 14; i++) s += '<path d="M0 -20V-42" stroke="#F4B731" stroke-width=".9" opacity=".55" stroke-linecap="round" transform="rotate(' + r(((i + 0.5) * 360) / 14) + ')"/>';
  s += '<circle r="18" fill="#76543A"/><circle r="14.5" fill="#5E4230"/>';
  [[5, "1.3 3.8"], [9, "1.7 4.0"], [12.5, "2 4.4"]].forEach(function (c) {
    s += '<circle r="' + c[0] + '" fill="none" stroke="#F4B731" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="' + c[1] + '" opacity=".9"/>';
  });
  return s + "</symbol>";
}
// white daisy, viewBox -50 -50 100 100
function daisySymbol() {
  var s = '<symbol id="dz" viewBox="-50 -50 100 100" overflow="visible">';
  for (var i = 0; i < 10; i++) s += '<ellipse cx="0" cy="-30" rx="7.2" ry="17" fill="#FFFDF5" stroke="#E0CE9A" stroke-width="1.2" transform="rotate(' + i * 36 + ')"/>';
  return s + '<circle r="12" fill="#FFDB3D" stroke="#F4B731" stroke-width="1.5"/><circle r="5" fill="#F4B731"/></symbol>';
}

// The <defs> every sheet carries: the flowers, small accents, wax for the seal, the liner pattern.
export function buildDefs() {
  var s =
    '<radialGradient id="wax" cx=".38" cy=".34" r=".72"><stop offset="0" stop-color="#EBC777"/><stop offset=".45" stop-color="#CF9A3E"/><stop offset=".85" stop-color="#A06E24"/><stop offset="1" stop-color="#7E5419"/></radialGradient>' +
    '<radialGradient id="waxIn" cx=".6" cy=".62" r=".7"><stop offset="0" stop-color="#D9A64B"/><stop offset="1" stop-color="#A97425"/></radialGradient>' +
    '<linearGradient id="satin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B99A68"/><stop offset=".35" stop-color="#F3E3BE"/><stop offset=".55" stop-color="#D9C08E"/><stop offset="1" stop-color="#A88A58"/></linearGradient>' +
    '<linearGradient id="pocket" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' +
    '<filter id="lift" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx=".8" dy="1.4" stdDeviation="1.4" flood-color="#1E0D0D" flood-opacity=".35"/></filter>' +
    '<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".9"/></filter>';
  // the airmail border of the invitation's location card
  s += '<pattern id="airmail" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="#FFFDF5"/><rect width="1.75" height="7" fill="#F5C6A5"/><rect x="3.5" width="1.75" height="7" fill="#A8B58A"/></pattern>';
  s += sunflowerSymbol() + daisySymbol();
  s += '<symbol id="leaf" viewBox="0 0 40 28" overflow="visible"><path d="M0 14C9 -2 28 -2 40 14 28 30 9 30 0 14Z" fill="#A8B58A"/><path d="M2 14H36" stroke="#68794D" stroke-width="1.3" stroke-linecap="round" opacity=".6"/></symbol>';
  s += '<symbol id="heart" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C1 8.5 3 5 6.4 5c2 0 3.5 1.1 5.6 3.2C14.1 6.1 15.6 5 17.6 5 21 5 23 8.5 21.6 11.8 19.5 16.4 12 21 12 21z" fill="currentColor"/></symbol>';
  s += '<symbol id="star" viewBox="0 0 24 24"><path d="M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7z" fill="currentColor"/></symbol>';
  s += '<symbol id="bfly" viewBox="0 0 60 40"><path d="M30 20C22 4 6 2 4 12c-1 8 8 12 16 10-6 2-12 6-9 12 3 5 14 2 19-14z" fill="currentColor"/><path d="M30 20C38 4 54 2 56 12c1 8-8 12-16 10 6 2 12 6 9 12-3 5-14 2-19-14z" fill="currentColor"/>' +
    '<circle cx="14" cy="13" r="3" fill="#FFF8E7" opacity=".85"/><circle cx="46" cy="13" r="3" fill="#FFF8E7" opacity=".85"/><path d="M30 12v18" stroke="#76543A" stroke-width="2.4" stroke-linecap="round"/><path d="M30 12q-4-7-8-8M30 12q4-7 8-8" fill="none" stroke="#76543A" stroke-width="1.2" stroke-linecap="round"/></symbol>';
  // envelope liner: scattered flat sunflowers, leaves and daisies on cream (each motif is repeated
  // across the tile edges so nothing is cut off where tiles meet)
  var TW = 56, TH = 52, items = [
    ["leaf", 4, 9, 13, -35], ["leaf", 13, 1, 12, 35], ["sf", 1, 0, 15, 0], ["dz", 17, 13, 5, 0],
    ["leaf", 37, 21, 13, 160], ["leaf", 28, 27, 12, 110], ["sf", 30, 17, 11, 0], ["dz", 41, 31, 6, 0],
    ["leaf", 8, 38, 11, 20], ["sf", 13, 34, 9, 0], ["dz", 5, 31, 5, 0],
    ["leaf", 46, 0, 11, -60], ["sf", 47, 43, 13, 0], ["dz", 26, 45, 5, 0], ["dz", 44, 6, 5, 0],
    ["star", 24, 9, 2.4, 0], ["star", 3, 23, 2, 0], ["heart", 21, 26, 2.6, 0], ["heart", 36, 4, 2.4, 0], ["star", 38, 40, 2.2, 0],
  ];
  s += '<pattern id="liner" patternUnits="userSpaceOnUse" width="' + TW + '" height="' + TH + '"><rect width="' + TW + '" height="' + TH + '" fill="' + K.creamBg + '"/>';
  items.forEach(function (it) {
    [-1, 0, 1].forEach(function (i) {
      [-1, 0, 1].forEach(function (j) {
        var x = it[1] + i * TW, y = it[2] + j * TH, w = it[3];
        if (x > TW || y > TH || x + w * 1.3 < 0 || y + w * 1.3 < 0) return;
        s += it[0] === "star" || it[0] === "heart" ? '<use href="#' + it[0] + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + w + '" color="' + (it[0] === "star" ? K.honey : K.rose) + '"/>' : useBox(it[0], x, y, w, it[4]);
      });
    });
  });
  s += "</pattern>";
  return "<defs>" + s + "</defs>";
}
// a symbol in a box at (x, y), w wide, turned about its centre
function useBox(id, x, y, w, rot) {
  var h = id === "leaf" ? (w * 28) / 40 : id === "bfly" ? (w * 2) / 3 : w;
  return '<use href="#' + id + '" x="' + r(x) + '" y="' + r(y) + '" width="' + r(w) + '" height="' + r(h) + '"' + (rot ? ' transform="rotate(' + rot + " " + r(x + w / 2) + " " + r(y + h / 2) + ')"' : "") + "/>";
}

/* ---------- placing the flowers ---------- */
// a symbol centred on (cx, cy), size wide; o: rot, c colour
export function use(id, cx, cy, size, o) {
  o = o || {};
  var h = id === "leaf" ? (size * 28) / 40 : id === "bfly" ? (size * 2) / 3 : size;
  return (
    '<use href="#' + id + '" x="' + r(-size / 2) + '" y="' + r(-h / 2) + '" width="' + r(size) + '" height="' + r(h) + '"' +
    ' transform="translate(' + r(cx) + " " + r(cy) + ")" + (o.rot ? " rotate(" + o.rot + ")" : "") + '"' +
    (o.c ? ' color="' + o.c + '"' : "") + "/>"
  );
}
// The invitation's corner bouquet (fillBouquets() and the .bq CSS): three leaves, a big, a middle
// and a small sunflower and two daisies in a square S mm wide. (x, y) is the outer corner of the
// square; corner "tl" | "tr" | "bl" | "br" mirrors it like the invitation does.
export function bouquet(x, y, S, corner) {
  var fx = corner === "tr" || corner === "br" ? -1 : 1,
    fy = corner === "bl" || corner === "br" ? -1 : 1,
    k = S / 100,
    g = '<g transform="translate(' + r(x) + " " + r(y) + ") scale(" + r(fx * k) + " " + r(fy * k) + ')">';
  g += useBox("leaf", 46, 2, 34, 25) + useBox("leaf", 2, 50, 34, 75) + useBox("leaf", 42, 52, 34, -20);
  g += useBox("sf", 0, 0, 62) + useBox("sf", 48, 30, 38) + useBox("sf", 12, 58, 26);
  g += useBox("dz", 62, 6, 15) + useBox("dz", 36, 70, 15);
  return g + "</g>";
}
// bouquets in the corners of a w x h card: list of [corner, size]; m = margin from the cut edge
export function bouquets(w, h, list, m) {
  m = m == null ? r(Math.max(2, Math.min(3.5, Math.min(w, h) * 0.024))) : m;
  return list
    .map(function (b) {
      var c = b[0];
      return bouquet(c === "tr" || c === "br" ? w - m : m, c === "bl" || c === "br" ? h - m : m, b[1], c);
    })
    .join("");
}
// small accents, as scattered on the invitation
export function bfly(x, y, w, rot, c) {
  return use("bfly", x, y, w, { rot: rot, c: c || K.peach });
}
export function star(x, y, w, c) {
  return use("star", x, y, w, { c: c || K.honey });
}
export function heart(x, y, w, c) {
  return use("heart", x, y, w, { c: c || K.rose });
}
// the invitation's ornament: dashed gold rules either side of a small flower
export function orn(cx, y, half, o) {
  o = o || {};
  var c = o.c || K.honey,
    gap = o.gap || 3.2,
    mid = o.mid === "heart" ? heart(cx, y, 3, o.mc) : o.mid === "star" ? star(cx, y, 2.8, o.mc) : use(o.mid || "sf", cx, y, o.ms || 5.2);
  return line("M" + r(cx - half) + " " + y + "H" + r(cx - gap), c, 0.3, "1.3 1.2") + line("M" + r(cx + gap) + " " + y + "H" + r(cx + half), c, 0.3, "1.3 1.2") + mid;
}
// date with the invitation's soft peach underline
export function underline(cx, y, half) {
  return '<path d="' + rr(r(cx - half), y, r(half * 2), 1, 0.5) + '" fill="' + K.peach + '"/>';
}
// the invitation's monogram: initials ini = [bride, groom] (escaped) in Playfair italic with a
// Dancing Script "&" in gold; o: c colour, amp colour
export function monogram(cx, cy, size, ini, o) {
  o = o || {};
  return (
    tx(cx - size * 0.7, cy + size * 0.34, ini[0], { f: "d", it: 1, s: size, c: o.c || K.brown }) +
    tx(cx - size * 0.02, cy + size * 0.3, "&amp;", { f: "s", w: 600, s: r(size * 0.72), c: o.amp || K.honey }) +
    tx(cx + size * 0.66, cy + size * 0.34, ini[1], { f: "d", it: 1, s: size, c: o.c || K.brown })
  );
}
// sage ring with a dashed gold ring inside and one small sunflower on top (the back cover seal)
export function ring(cx, cy, R, o) {
  o = o || {};
  var s = '<circle cx="' + r(cx) + '" cy="' + r(cy) + '" r="' + r(R) + '" fill="none" stroke="' + (o.dark ? K.honey : K.sage) + '" stroke-width="' + (o.w || 0.45) + '"/>';
  s += '<circle cx="' + r(cx) + '" cy="' + r(cy) + '" r="' + r(R * 0.95) + '" fill="none" stroke="' + (o.dark ? K.cream : K.honey) + '" stroke-width=".25" stroke-dasharray=".9 1.1"' + (o.dark ? ' opacity=".6"' : "") + "/>";
  if (o.flower !== false) {
    var f = o.flower || R * 0.27;
    s += '<circle cx="' + r(cx) + '" cy="' + r(cy - R) + '" r="' + r(f * 0.62) + '" fill="' + (o.bg || K.paper) + '"/>' + use("sf", cx, cy - R, f);
  }
  return s;
}

/* ---------- small line icons for the order of the day ---------- */
export function icon(name, x, y, c) {
  var g = '<g fill="none" stroke="' + c + '" stroke-width=".32" stroke-linecap="round" stroke-linejoin="round">';
  if (name === 0) g += '<circle cx="' + (x - 1) + '" cy="' + (y + 0.6) + '" r="1.7"/><circle cx="' + (x + 1) + '" cy="' + (y + 0.6) + '" r="1.7"/><path d="M' + (x + 1) + " " + (y - 1.1) + "l-.7 -.8 .7 -.7 .7 .7Z" + '"/>';
  if (name === 1) g += "</g>" + use("sf", x, y, 6) + '<g fill="none">';
  if (name === 2) g += '<path d="' + rr(x - 2.8, y - 1.6, 5.6, 3.8, 0.6) + '"/><circle cx="' + x + '" cy="' + (y + 0.3) + '" r="1.1"/><path d="M' + (x - 1) + " " + (y - 1.6) + "l.5 -.8h1l.5 .8" + '"/>';
  if (name === 3) g += '<circle cx="' + x + '" cy="' + y + '" r="2.1"/><circle cx="' + x + '" cy="' + y + '" r="1.3"/><path d="M' + (x - 3.2) + " " + (y - 2) + "v4M" + (x + 3.2) + " " + (y - 1.2) + "v3.2" + '"/><ellipse cx="' + (x + 3.2) + '" cy="' + (y - 1.6) + '" rx=".45" ry=".7"/>';
  if (name === 4) g += '<path d="M' + (x + 0.8) + " " + (y - 2.4) + "A2.6 2.6 0 1 0 " + (x + 0.8) + " " + (y + 2.4) + "A2 2 0 1 1 " + (x + 0.8) + " " + (y - 2.4) + 'Z"/><path d="M' + (x + 2) + " " + (y - 1.6) + "l.3 .6 .6 .1 -.45 .4 .1 .6 -.55 -.3 -.55 .3 .1 -.6 -.45 -.4 .6 -.1Z" + '"/>';
  return g + "</g>";
}
// map pin, as on the invitation's location card
export function pin(x, y, s, c) {
  var k = s / 24;
  return '<g transform="translate(' + r(x - s / 2) + " " + r(y - s) + ") scale(" + r(k) + ')"><path d="M12 2C7.6 2 4 5.5 4 9.9 4 15.8 12 22 12 22s8-6.2 8-12.1C20 5.5 16.4 2 12 2z" fill="' + (c || "#E9A88A") + '" stroke="#76543A" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="10" r="3" fill="#FFFDF5"/></g>';
}

// wax seal stamped with the initials ini = [bride, groom], already escaped (unchanged gold wax)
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
  s += '<text x="' + r(cx + 0.2) + '" y="' + r(cy + rad * 0.1 + 0.2) + '" font-family="' + SEAL + '" font-size="' + r(rad * 0.32) + '" text-anchor="middle" fill="#F2D592">' + ini[0] + ini[1] + '</text>';
  s += '<text x="' + cx + '" y="' + r(cy + rad * 0.1) + '" font-family="' + SEAL + '" font-size="' + r(rad * 0.32) + '" text-anchor="middle" fill="#6E4A14">' + ini[0] + ini[1] + '</text>';
  s += '<path d="' + d + '" fill="none" stroke="#6B4612" stroke-width=".3" opacity=".5"/>';
  return s;
}

// A photo clipped to shapeD (default: the rectangle). src: an already resolved URL or "" for the
// placeholder; clipId: unique within the sheet (the caller counts).
export function photo(x, y, w, h, src, clipId, shapeD) {
  var id = clipId,
    s = '<clipPath id="' + id + '"><path d="' + (shapeD || rr(x, y, w, h, 0)) + '"/></clipPath><g clip-path="url(#' + id + ')">';
  if (src) s += '<image href="' + esc(src) + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid slice"/>';
  else {
    s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#F3EEDD"/>';
    s += '<g opacity=".55">' + use("sf", x + w / 2, y + h / 2, Math.min(w, h) * 0.3) + "</g>";
  }
  return s + "</g>";
}
