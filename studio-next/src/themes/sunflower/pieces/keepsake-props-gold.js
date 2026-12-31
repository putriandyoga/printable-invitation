// Pure ES module: usable from Node and the browser.
// Gold keepsake props: four A4 portrait SVG sheets of die-less pieces (mahogany, parchment and a
// gilt line-art sunflower). Ported from keepsake-props-gold.html; geometry, sizes and colours are
// the page's own. The calendar is worked out from the first event's date.
import { fill, textVars, escHtml } from "../../../engine/text.js";
import { firstDate } from "../../../engine/events.js";
import { dateWords } from "../../../engine/dates.js";
import { f, piece as shapePiece, ellipse, ribbonPath } from "./props/shapes.js";
import { calendarOf, sizeAttr, textAt } from "./keepsake-props.js";

const W = 210;
const H = 297;

/* ================= palette ================= */
const MAH = "#4A1915"; // deep mahogany paper
const INK = "#5B211B"; // mahogany ink on light paper
const PAPER = "#EEDFCC"; // parchment blush
const CUT = "#b3a594"; // thin cut line

const SHEETS = [
  ["sheet1", "Sheet 1, invitation, save the date, date numeral, monogram and name tags"],
  ["sheet2", "Sheet 2, vows booklets and ribbons"],
  ["sheet3", "Sheet 3, verse card and wax seals"],
  ["sheet4", "Sheet 4, envelope liner"],
];
const ITEMS = SHEETS.map(([key, label]) => ({ key, label, group: "Sheets", default: 1 }));
const OPTIONS = [
  { key: "sheets", label: "How many of each sheet", type: "counts", default: Object.fromEntries(ITEMS.map((it) => [it.key, 1])), items: ITEMS },
];

function optionsWithDefaults(given) {
  const own = given && given.sheets && typeof given.sheets === "object" ? given.sheets : {};
  const sheets = {};
  for (const it of ITEMS) {
    const n = Math.round(Number(it.key in own ? own[it.key] : 1));
    sheets[it.key] = Number.isFinite(n) ? Math.max(0, Math.min(200, n)) : 1;
  }
  return { sheets };
}

/* ================= the gilt line sunflower =================
   petals drawn as outlines, seed head as a golden-angle (phyllotaxis) dot spiral.
   Paint comes from the <use>: stroke + fill = a gold gradient, stroke-width set per use. */
function petals(n, scale, rot) {
  let p = "";
  for (let i = 0; i < n; i++) {
    p += '<g transform="rotate(' + f((i * 360) / n + rot) + ") scale(" + scale + ')">' +
      '<path d="M0 -17C4.4 -24 6 -36 0 -48C-6 -36 -4.4 -24 0 -17Z" fill="none"/>' +
      '<path d="M0 -21V-42" fill="none" opacity=".55"/></g>';
  }
  return p;
}
function seeds() {
  let s = "";
  for (let i = 1; i <= 150; i++) {
    const r = 1.3 * Math.sqrt(i);
    const a = (i * 137.508 * Math.PI) / 180;
    s += '<circle cx="' + f(r * Math.cos(a)) + '" cy="' + f(r * Math.sin(a)) + '" r="' + f(0.38 + i / 600) + '" stroke="none"/>';
  }
  return s;
}
function halo() {
  let h = "";
  for (let i = 0; i < 24; i++) {
    h += '<path transform="rotate(' + f(i * 15) + ')" d="M0 -29C3.6 -34 4.4 -42 0 -49C-4.4 -42 -3.6 -34 0 -29Z" fill="none"/>';
  }
  return h;
}
const DEFS =
  '<defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A9772A"/><stop offset=".5" stop-color="#E0B65E"/><stop offset="1" stop-color="#B5832F"/></linearGradient>' +
  '<linearGradient id="goldD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7E5217"/><stop offset=".5" stop-color="#A8792C"/><stop offset="1" stop-color="#83561A"/></linearGradient>' +
  '<radialGradient id="wax" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#EFCB7A"/><stop offset=".5" stop-color="#C99A42"/><stop offset="1" stop-color="#8F6320"/></radialGradient>' +
  '<symbol id="sfl" viewBox="-50 -50 100 100" overflow="visible">' + petals(18, 0.84, 10) + petals(18, 1, 0) + '<circle r="17" fill="none"/>' + seeds() + "</symbol>" +
  '<symbol id="ring" viewBox="-50 -50 100 100" overflow="visible">' + petals(22, 0.86, 8.18) + petals(22, 1, 0) + '<circle r="17" fill="none"/></symbol>' +
  // halo: short petals around a wide open centre, for framing one number
  '<symbol id="halo" viewBox="-50 -50 100 100" overflow="visible">' + halo() + '<circle r="26" fill="none"/></symbol></defs>';

/* ================= helpers (txt is escaped by the caller) ================= */
const BI = 'font-family="Bodoni Moda,Didot,serif" font-style="italic" font-weight="400"';
const BR = 'font-family="Bodoni Moda,Didot,serif" font-weight="400"';
const JO = 'font-family="Jost,sans-serif" font-weight="300"';
const e = escHtml;
const T = (x, y, txt, a) => textAt(x, y, txt, a);
// Pure SVG has no fit(): long text shrinks by an estimate from its character count so it stays
// inside maxW mm, not under 7 pt, and breaks onto lines past that (keepsake-props.js sizeAttr).
// Text that fits keeps the page's own size (em: average glyph width in em).
const sz = (text, base, maxW, ls, em) => sizeAttr(text, base, maxW, ls, em);
const opt = (s, out) => (String(s || "").trim() ? out : "");
const piece = (d, fillColor) => shapePiece(d, fillColor, CUT);

function flower(id, cx, cy, d, deep, sw, rot) {
  const g = "url(#" + (deep ? "goldD" : "gold") + ")";
  return '<use href="#' + id + '" x="' + f(cx - d / 2) + '" y="' + f(cy - d / 2) + '" width="' + d + '" height="' + d +
    '" fill="' + g + '" stroke="' + g + '" stroke-width="' + (sw || 1.1) + '"' +
    (rot ? ' transform="rotate(' + rot + " " + f(cx) + " " + f(cy) + ')"' : "") + "/>";
}
function hair(d, deep, w) {
  return '<path d="' + d + '" fill="none" stroke="url(#' + (deep ? "goldD" : "gold") + ')" stroke-width="' + (w || 0.3) + '"/>';
}
const rule = (cx, y, half, deep) => hair("M" + f(cx - half) + " " + y + "H" + f(cx + half), deep, 0.25);

/* ================= silhouettes ================= */
function arch(x, y, w, h) {
  const r = w / 2;
  return "M" + x + " " + f(y + h) + "V" + f(y + r) + "A" + r + " " + r + " 0 0 1 " + f(x + w) + " " + f(y + r) + "V" + f(y + h) + "Z";
}
function cham(x, y, w, h, c) {
  return "M" + f(x + c) + " " + y + "H" + f(x + w - c) + "L" + f(x + w) + " " + f(y + c) + "V" + f(y + h - c) + "L" + f(x + w - c) + " " + f(y + h) +
    "H" + f(x + c) + "L" + x + " " + f(y + h - c) + "V" + f(y + c) + "Z";
}
const circle = (cx, cy, r) => ellipse(cx, cy, r, r);

function svg(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm">` + DEFS + inner + "</svg>";
}

/* ================= the pieces ================= */
function makePieces(d) {
  const t = d.t;

  // 1. the invitation: tall arch, parchment, gilt sunflower crest
  function mainCard(x, y) {
    const w = 112;
    const h = 176;
    const cx = x + w / 2;
    let s = piece(arch(x, y, w, h), PAPER);
    s += hair(arch(x + 5, y + 5, w - 10, h - 10), true, 0.3);
    s += flower("sfl", cx, y + 30, 30, true, 1.05);
    s += opt(t.together, T(cx, y + 62, e(t.together), JO + sz(t.together, 3.3, 96, 0.25, 0.5) + ' letter-spacing=".25" fill="' + INK + '"'));
    s += T(cx, y + 84, e(d.bride), BI + sz(d.bride, 20, 90) + ' fill="' + INK + '"');
    s += opt(t.and, T(cx, y + 94, e(t.and), BI + ' font-size="6" fill="#8E5F1C"'));
    s += T(cx, y + 111, e(d.groom), BI + sz(d.groom, 20, 90) + ' fill="' + INK + '"');
    s += opt(t.invite, T(cx, y + 123, e(t.invite), JO + sz(t.invite, 3.3, 96, 0.25, 0.5) + ' letter-spacing=".25" fill="' + INK + '"'));
    s += rule(cx, y + 131, 10, true);
    s += opt(t.dateLine1, T(cx, y + 141, e(t.dateLine1), BR + sz(t.dateLine1, 5, 96, 0, 0.5) + ' fill="' + INK + '"'));
    s += opt(t.dateLine2, T(cx, y + 148, e(t.dateLine2), BR + sz(t.dateLine2, 5, 96, 0, 0.5) + ' fill="' + INK + '"'));
    s += opt(d.times, T(cx, y + 160, e(d.times), JO + sz(d.times, 3, 96, 0.25, 0.5) + ' letter-spacing=".25" fill="' + INK + '"'));
    return s;
  }

  // 2. save the date: mahogany, the day held inside a gilt petal ring
  function calendar(x, y) {
    const w = 72;
    const h = 102;
    const cx = x + w / 2;
    let s = piece(cham(x, y, w, h, 6), MAH);
    s += hair(cham(x + 3.5, y + 3.5, w - 7, h - 7, 4.5), false, 0.3);
    s += opt(t.saveTheDate, T(cx, y + 18, e(t.saveTheDate), BI + sz(t.saveTheDate, 8, 58) + ' fill="' + PAPER + '"'));
    s += opt(t.calendarMonth, T(cx, y + 25, e(t.calendarMonth), JO + sz(t.calendarMonth, 3.2, 58, 0.4, 0.5) + ' letter-spacing=".4" fill="' + PAPER + '" opacity=".75"'));
    const gx = x + 9;
    const cw = (w - 18) / 7;
    if (d.cal) {
      t.weekdays.forEach((wd, i) => {
        s += T(gx + cw * (i + 0.5), y + 35, e(wd), JO + ' font-size="2.7" fill="#E0B65E"');
      });
      for (let dn = 1; dn <= d.cal.days; dn++) {
        const k = d.cal.first + dn - 1;
        const tx = gx + cw * ((k % 7) + 0.5);
        const ty = y + 44 + Math.floor(k / 7) * 8.3;
        if (dn === d.cal.day) s += flower("halo", tx, ty - 1.25, 11.4, false, 2.2);
        s += T(tx, ty, dn, BR + ' font-size="3.5" fill="' + PAPER + '"' + (dn === d.cal.day ? ' font-weight="500"' : ' opacity=".85"'));
      }
    }
    s += T(cx, y + 95, e(d.bride) + " &amp; " + e(d.groom), BI + sizeAttr(d.bride + " & " + d.groom, 4.4, 58, 0, 0.62, 40) + ' fill="#E0B65E"');
    return s;
  }

  // 3. the numeral: a Didone day number
  function numeral(x, y) {
    const w = 56;
    const h = 88;
    const cx = x + w / 2;
    let s = piece(arch(x, y, w, h), PAPER);
    s += hair(arch(x + 3.5, y + 3.5, w - 7, h - 7), true, 0.3);
    s += flower("sfl", cx, y + 15, 12, true, 1.5);
    if (d.cal) {
      s += T(cx, y + 54, d.cal.day, BR + ' font-size="34" fill="' + INK + '"');
      s += T(cx, y + 67, e(d.month), BI + sz(d.month, 7.5, 44) + ' fill="' + INK + '"');
      s += T(cx, y + 76, d.cal.year, JO + ' font-size="3.6" letter-spacing="1.2" fill="' + INK + '"');
    }
    return s;
  }

  // 4. monogram disc
  function monogram(cx, cy) {
    let s = piece(circle(cx, cy, 34), MAH);
    s += flower("ring", cx, cy, 60, false, 0.55);
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="15.5" fill="' + MAH + '"/>';
    s += hair("M" + f(cx + 0.5) + " " + f(cy - 9) + "L" + f(cx - 0.5) + " " + f(cy + 9), false, 0.25);
    s += T(cx - 5.2, cy + 4.2, e(d.i1), BI + ' font-size="15" fill="' + PAPER + '"');
    s += T(cx + 5.4, cy + 7.2, e(d.i2), BI + ' font-size="15" fill="' + PAPER + '"');
    return s;
  }

  // 5. name tags
  function nameTag(x, y, name, role, dark) {
    const w = 112;
    const h = 30;
    const bg = dark ? MAH : PAPER;
    const fg = dark ? PAPER : INK;
    let s = piece(cham(x, y, w, h, 5), bg);
    s += hair(cham(x + 2.5, y + 2.5, w - 5, h - 5, 3.6), !dark, 0.25);
    s += '<circle cx="' + (x + 10) + '" cy="' + (y + h / 2) + '" r="2.1" fill="#fff" stroke="' + CUT + '" stroke-width=".15"/>' +
      '<circle cx="' + (x + 10) + '" cy="' + (y + h / 2) + '" r="3.1" fill="none" stroke="url(#' + (dark ? "gold" : "goldD") + ')" stroke-width=".35"/>';
    s += T(x + 62, y + 17, e(name), BI + sz(name, 13, 80) + ' fill="' + fg + '"');
    s += opt(role, T(x + 62, y + 24, e(role), JO + sz(role, 3, 80, 0.3, 0.5) + ' letter-spacing=".3" fill="' + fg + '" opacity=".8"'));
    return s;
  }

  // 6. vows booklet (outside spread: back | front, fold in the middle)
  function vows(x, y, who, dark) {
    const w = 128;
    const h = 90;
    const half = w / 2;
    const bg = dark ? MAH : PAPER;
    const fg = dark ? PAPER : INK;
    const fx = x + half;
    const cx = fx + half / 2;
    const [whose, title] = [fill(t.vows[0] || "", { ...d.v, name: who }), t.vows[1] || ""];
    let s = piece(cham(x, y, w, h, 5), bg);
    s += '<path d="M' + fx + " " + (y - 6) + "V" + (y - 2) + "M" + fx + " " + (y + h + 2) + "V" + (y + h + 6) + '" stroke="' + CUT + '" stroke-width=".2"/>';
    s += flower("sfl", x + half / 2, y + h / 2, 12, !dark, 1.5);
    s += hair(arch(fx + 9, y + 9, half - 18, h - 18), !dark, 0.3);
    s += flower("sfl", cx, y + 28, 16, !dark, 1.3);
    s += opt(whose, T(cx, y + 52, e(whose), BI + sz(whose, 7, 44) + ' fill="' + fg + '"'));
    s += opt(title, T(cx, y + 64, e(title), BI + sz(title, 13, 44) + ' fill="' + fg + '"'));
    return s;
  }

  // 7. ribbons
  function ribbon(x, y, w, txt, dark) {
    const h = 15;
    const bg = dark ? MAH : PAPER;
    const fg = dark ? PAPER : INK;
    let s = piece(ribbonPath(x, y, w, h, 5), bg);
    s += hair("M" + (x + 8) + " " + (y + 2) + "H" + (x + w - 8) + "M" + (x + 8) + " " + (y + h - 2) + "H" + (x + w - 8), !dark, 0.25);
    s += opt(txt, T(x + w / 2, y + 10, e(txt), BI + sz(txt, 7.5, w - 30) + ' fill="' + fg + '"'));
    return s;
  }

  // 8. verse card
  function verseCard(x, y) {
    const w = 92;
    const h = 130;
    const cx = x + w / 2;
    let s = piece(arch(x, y, w, h), MAH);
    s += hair(arch(x + 4, y + 4, w - 8, h - 8), false, 0.3);
    s += flower("sfl", cx, y + 26, 22, false, 1.1);
    t.verse.forEach((l, i) => {
      s += T(cx, y + 54 + i * 7.6, e(l), BI + sz(l, 4.4, 78, 0, 0.5) + ' fill="' + PAPER + '"');
    });
    s += rule(cx, y + 108, 8, false);
    s += opt(t.verseRef, T(cx, y + 117, e(t.verseRef), JO + sz(t.verseRef, 3.2, 76, 0.4, 0.62) + ' letter-spacing=".4" fill="#E0B65E"'));
    return s;
  }

  // 9. wax seals (printed)
  function seal(cx, cy, mono) {
    let p = "";
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const r = 15 + 0.9 * Math.sin(a * 9) + 0.5 * Math.sin(a * 5 + 1.3);
      p += (i ? "L" : "M") + f(cx + r * Math.cos(a)) + " " + f(cy + r * Math.sin(a));
    }
    let s = '<path d="' + p + 'Z" fill="url(#wax)" stroke="' + CUT + '" stroke-width=".15"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="11" fill="none" stroke="#7A5216" stroke-width=".45" opacity=".55"/>' +
      '<circle cx="' + f(cx - 0.3) + '" cy="' + f(cy - 0.3) + '" r="11" fill="none" stroke="#F7DFA0" stroke-width=".3" opacity=".7"/>';
    if (mono) {
      s += T(cx - 2.8 + 0.25, cy + 2.6 + 0.25, e(d.i1), BI + ' font-size="9" fill="#7A5216" opacity=".7"') +
        T(cx + 3 + 0.25, cy + 4.4 + 0.25, e(d.i2), BI + ' font-size="9" fill="#7A5216" opacity=".7"') +
        T(cx - 2.8, cy + 2.6, e(d.i1), BI + ' font-size="9" fill="#F5D98F"') +
        T(cx + 3, cy + 4.4, e(d.i2), BI + ' font-size="9" fill="#F5D98F"');
    } else {
      s += '<use href="#sfl" x="' + f(cx - 8.5 + 0.3) + '" y="' + f(cy - 8.5 + 0.3) + '" width="17" height="17" fill="#7A5216" stroke="#7A5216" stroke-width="1.6" opacity=".6"/>' +
        '<use href="#sfl" x="' + f(cx - 8.5) + '" y="' + f(cy - 8.5) + '" width="17" height="17" fill="#F5D98F" stroke="#F5D98F" stroke-width="1.6"/>';
    }
    return s;
  }

  // 10. envelope liner: sparse gilt sunflowers on mahogany (the page's seeded generator, seed 17)
  function liner() {
    let s = '<rect width="210" height="297" fill="' + MAH + '"/>';
    let seed = 17;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 4; c++) {
        const x = c * 56 + (r % 2 ? 28 : 6) + (rnd() - 0.5) * 12;
        const y = r * 45 + 10 + (rnd() - 0.5) * 12;
        const dd = 15 + rnd() * 13;
        s += flower(rnd() < 0.8 ? "sfl" : "ring", x, y, f(dd), false, f(1.6 * (24 / dd)), Math.round(rnd() * 360));
      }
    }
    return s;
  }

  return {
    sheet1: () =>
      mainCard(12, 12) + calendar(132, 12) + numeral(140, 124) + monogram(168, 252) +
      nameTag(12, 206, d.bride, t.roles[0] || "", false) + nameTag(12, 248, d.groom, t.roles[1] || "", true),
    sheet2: () =>
      vows(41, 14, d.bride, true) + vows(41, 118, d.groom, false) +
      ribbon(30, 228, 150, t.roles[0] || "", false) + ribbon(30, 252, 150, t.roles[1] || "", true),
    sheet3: () =>
      verseCard(14, 14) + seal(140, 40, true) + seal(178, 40, false) + seal(140, 82, false) + seal(178, 82, true) +
      seal(140, 124, true) + seal(178, 124, false),
    sheet4: liner,
  };
}

const list = (v) => (Array.isArray(v) ? v.map((x) => String(x == null ? "" : x)) : v == null || v === "" ? [] : String(v).split("\n"));

function render(ctx) {
  const o = optionsWithDefaults(ctx.options);
  const project = ctx.project || {};
  const texts = ctx.texts || {};
  const lang = ctx.lang || project.lang;
  const warnings = [];
  const iso = firstDate(project.events);
  if (!iso) warnings.push("No event date yet: the props print without a date or calendar");
  const own = dateWords(iso, lang === "id" ? "id" : "en");
  const en = dateWords(iso, "en");
  // the times, as typed ("07.00"), for the events the props know
  const known = (project.events || []).filter((ev) => ev && (ev.type === "akad" || ev.type === "resepsi"));
  const startOf = (type) => {
    const ev = known.find((x) => x.type === type);
    return ev ? String(ev.start || "").trim() : "";
  };
  const akad = startOf("akad");
  const resepsi = startOf("resepsi");
  const timesKey = akad && resepsi ? "times" : resepsi ? "timesResepsi" : akad ? "timesAkad" : "";
  const up = (s) => String(s || "").toLocaleUpperCase("id");
  const v = {
    ...textVars(project, lang),
    dayWords: own ? own.dayWords : "",
    yearWords: own ? own.yearWords : "",
    dayWordsEn: en ? en.dayWords : "",
    yearWordsEn: en ? en.yearWords : "",
    month: own ? own.month : "",
    monthEn: en ? en.month : "",
    year: own ? String(own.year) : "",
    akad,
    resepsi,
  };
  const religious = project.religious || {};
  const islamic = !!religious.islamic;
  const one = (k) => fill(texts[`propsGold.${k}`], v).trim();
  const many = (k) => list(texts[`propsGold.${k}`]).map((s) => fill(s, v));
  const t = {
    together: one("together"), and: one("and"), invite: one("invite"),
    dateLine1: iso ? one("dateLine1") : "", dateLine2: iso ? one("dateLine2") : "",
    saveTheDate: one("saveTheDate"), calendarMonth: iso ? one("calendarMonth") : "", weekdays: many("weekdays"),
    roles: many("roles"), vows: list(texts["propsGold.vows"]),
    // religious off: neutral wording in the same seven-line slot, signed with the couple
    verse: (islamic ? many("verse") : many("versePlain")).filter((l) => l.trim()),
    verseRef: islamic ? one("verseRef") : one("verseRefPlain"),
  };
  const couple = project.couple || {};
  const bride = String((couple.bride && couple.bride.short) || "");
  const groom = String((couple.groom && couple.groom.short) || "");
  const initial = (s) => up(Array.from(String(s).trim())[0] || "");
  const d = {
    t, v, bride, groom, i1: initial(bride), i2: initial(groom),
    cal: calendarOf(iso), month: v.month,
    times: timesKey ? one(timesKey) : "",
  };
  const P = makePieces(d);
  const pages = [];
  SHEETS.forEach(([key, label]) => {
    const body = svg(P[key]());
    for (let i = 0; i < o.sheets[key]; i++) pages.push({ w: W, h: H, svg: body, label });
  });
  if (!pages.length) warnings.push("No sheets chosen: set how many of each sheet to print");
  return { pages, warnings };
}

export default {
  id: "keepsake-props-gold",
  kind: "extra",
  name: "Keepsake props, gold",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: [{ id: "a4", w: W, h: H }],
  bleed: false,
  stocks: ["ivory"],
  options: OPTIONS,
  textKeys: [
    "propsGold.together", "propsGold.and", "propsGold.invite", "propsGold.dateLine1", "propsGold.dateLine2",
    "propsGold.times", "propsGold.timesResepsi", "propsGold.timesAkad", "propsGold.saveTheDate",
    "propsGold.calendarMonth", "propsGold.weekdays", "propsGold.roles", "propsGold.vows",
    "propsGold.verse", "propsGold.verseRef", "propsGold.versePlain", "propsGold.verseRefPlain",
  ],
  render,
};
