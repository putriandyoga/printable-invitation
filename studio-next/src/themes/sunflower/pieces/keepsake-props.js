// Pure ES module: usable from Node and the browser.
// Photo-shoot keepsake props, mahogany + sunflower: six A4 portrait SVG sheets of die-less pieces
// cut by hand along thin grey lines. Ported from keepsake-props.html; geometry, sizes and colours
// are the page's own. The calendar is worked out from the first event's date.
import { MIN_MM, layLines } from "../wrap.js";
import { fill, textVars, escHtml } from "../../../engine/text.js";
import { firstDate } from "../../../engine/events.js";
import { dateWords } from "../../../engine/dates.js";
import { SYMBOLS, bouquet as flBouquet } from "../flora.js";
import { CUT, f, piece, inset, notch, arch, ribbonPath, ellipse, wavyCircle, liner } from "./props/shapes.js";

const W = 210;
const H = 297;

/* ================= colours ================= */
const MAH = "#6A2420"; // mahogany (gown)
const CREAM = "#FBF3E4";
const WHITE = "#FFFFFF";
const GOLD = "#D9A441";

const SHEETS = [
  ["sheet1", "Sheet 1, main card, calendar, date block, monogram and name tags"],
  ["sheet2", "Sheet 2, vows booklets and ribbons"],
  ["sheet3", "Sheet 3, quote card, ribbons, wax seal stickers and verse card"],
  ["sheet4", "Sheet 4, profiles, event details, RSVP and thank-you card"],
  ["sheet5", "Sheet 5, photo frames, badges and tags"],
  ["sheet6", "Sheet 6, envelope liner"],
];
const ITEMS = SHEETS.map(([key, label]) => ({ key, label, group: "Sheets", default: 1 }));

// Photo choices: "" = the project's first (second) photo, or the empty frame when there is none;
// "none" = the empty frame; anything else is a photo file name. The project screen adds the
// project's photos after these two (choicesFrom "photos").
const OPTIONS = [
  { key: "photo1", label: "Photo frame 1", type: "choice", default: "", choicesFrom: "photos",
    choices: [{ value: "", label: "First photo" }, { value: "none", label: "Empty frame" }] },
  { key: "photo2", label: "Photo frame 2", type: "choice", default: "", choicesFrom: "photos",
    choices: [{ value: "", label: "Second photo" }, { value: "none", label: "Empty frame" }] },
  { key: "sheets", label: "How many of each sheet", type: "counts", default: Object.fromEntries(ITEMS.map((it) => [it.key, 1])), items: ITEMS },
];

function optionsWithDefaults(given) {
  const o = given || {};
  const own = o.sheets && typeof o.sheets === "object" ? o.sheets : {};
  const sheets = {};
  for (const it of ITEMS) {
    const n = Math.round(Number(it.key in own ? own[it.key] : 1));
    sheets[it.key] = Number.isFinite(n) ? Math.max(0, Math.min(200, n)) : 1;
  }
  const photo = (k) => (typeof o[k] === "string" ? o[k] : "");
  return { photo1: photo("photo1"), photo2: photo("photo2"), sheets };
}

// The month of iso: first = weekday of the 1st (0 = Sunday), days in the month, the day itself.
export function calendarOf(iso) {
  const w = dateWords(iso, "en");
  if (!w) return null;
  const month = Number(String(iso).slice(5, 7));
  return {
    first: new Date(Date.UTC(w.year, month - 1, 1)).getUTCDay(),
    days: new Date(Date.UTC(w.year, month, 0)).getUTCDate(),
    day: w.day,
    month,
    year: w.year,
  };
}

// "07.00" -> "07:00 AM", "13.30" -> "01:30 PM" (the page's time format); anything else as typed.
function clock(t) {
  const s = String(t || "").trim();
  const m = /^(\d{1,2})[.:](\d{2})$/.exec(s);
  if (!m || Number(m[1]) > 23) return s;
  const h = Number(m[1]);
  return `${String(h % 12 || 12).padStart(2, "0")}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

/* ================= small helpers (txt is escaped by the caller) ================= */
const T = (x, y, txt, a) => textAt(x, y, txt, a);
const DS = 'font-family="Dancing Script,cursive" font-weight="700"';
const PF = 'font-family="Playfair Display,Georgia,serif" font-weight="500"';
const CG = 'font-family="Cormorant Garamond,Georgia,serif" font-style="italic" font-weight="600"';
const UI = 'font-family="DM Sans,sans-serif" font-weight="700"';
const sf = (cx, cy, d) => '<use href="#sf" x="' + f(cx - d / 2) + '" y="' + f(cy - d / 2) + '" width="' + d + '" height="' + d + '"/>';
const line = (d, color, w, dash) =>
  '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + "/>";
const minidiv = (cx, cy, half, color) =>
  line("M" + f(cx - half) + " " + cy + "H" + f(cx - 4.5) + "M" + f(cx + 4.5) + " " + cy + "H" + f(cx + half), color, ".3") + sf(cx, cy, 6);
const bouquet = (ax, ay, sx, sy, S) => flBouquet(ax, ay, S, { sx, sy });
const e = escHtml;
// Pure SVG has no fit(): long text shrinks by an estimate from its character count (em = a wide
// average glyph width of these fonts, ls = letter spacing) so it stays inside maxW mm, but not
// under 7 pt. Text that fits keeps its base size, so the page's own names print exactly as the source.
export function fitSize(text, base, maxW, ls = 0, em = 0.62) {
  const n = Array.from(String(text == null ? "" : text)).length;
  if (!n || n * (base * em + ls) <= maxW) return base;
  return f(Math.max(Math.min(MIN_MM, base), (maxW / n - ls) / em));
}
// font-size for T: fitSize's, and when the text cannot fit one line at 7 pt, what T needs to break
// it onto two or three lines (data-wrap: base size, room, letter spacing, em; T removes it)
// first: a narrower room for the first of two or more lines (beside a calendar's last row)
export function sizeAttr(text, base, maxW, ls = 0, em = 0.62, first = 0) {
  const n = Array.from(String(text == null ? "" : text)).length;
  const wraps = n && n * (Math.min(MIN_MM, base) * em + ls) > maxW;
  return ' font-size="' + fitSize(text, base, maxW, ls, em) + '"' + (wraps ? ' data-wrap="' + [base, maxW, ls, em, first].join(" ") + '"' : "");
}
const plainLen = (s) => Array.from(String(s).replace(/&[a-z#0-9]+;/gi, "&")).length;
// A centred text at (x, y) with attributes a; with sizeAttr's data-wrap, its lines (see wrap.js),
// 1.2 em apart, going up from y (the last line on y's baseline): what such a line sits over (a
// title, the card's frame) keeps its room. down: wrapped lines go down from this baseline instead
// (for a text under a title with room below it).
export function textAt(x, y, txt, a, { down } = {}) {
  const one = (yy, t, attrs) => '<text x="' + f(x) + '" y="' + f(yy) + '" text-anchor="middle" ' + attrs + ">" + t + "</text>";
  const m = / data-wrap="([^"]+)"/.exec(a);
  if (!m) return one(y, txt, a);
  const [base, maxW, ls, em, first] = m[1].split(" ").map(Number);
  const room = (i, n) => (first && i === 0 && n > 1 ? first : maxW);
  const lay = layLines(txt, base, room, (str, size) => plainLen(str) * (size * em + ls));
  const attrs = a.replace(m[0], "").replace(/font-size="[^"]*"/, 'font-size="' + lay.size + '"');
  const n = lay.lines.length;
  if (down != null && n > 1) return lay.lines.map((l, i) => one(down + i * lay.size * 1.2, l, attrs)).join("");
  return lay.lines.map((l, i) => one(y - (n - 1 - i) * lay.size * 1.2, l, attrs)).join("");
}
const sz = (text, base, maxW, ls) => sizeAttr(text, base, maxW, ls);
// a text line only when there is something to print
const opt = (s, out) => (String(s || "").trim() ? out : "");

function svg(inner) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm">` +
    SYMBOLS +
    '<defs><radialGradient id="wax" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#F2CF7A"/><stop offset=".55" stop-color="#D9A441"/><stop offset="1" stop-color="#A9761F"/></radialGradient></defs>' +
    inner + "</svg>"
  );
}

/* ================= the pieces ================= */
function makePieces(d) {
  const t = d.t;

  // 1. main wedding card (arch, mahogany frame, cream panel)
  function mainCard(x, y) {
    const w = 120;
    const h = 172;
    const cx = x + w / 2;
    let s = piece(arch(x, y, w, h), MAH);
    s += inset(arch(x + 4, y + 4, w - 8, h - 8), CREAM);
    s += inset(arch(x + 6.5, y + 6.5, w - 13, h - 13), null, GOLD, ".3", ".9 .7");
    s += sf(cx, y + 17, 13);
    s += opt(t.weddingOf, T(cx, y + 38, e(t.weddingOf), UI + ' font-size="3.3" letter-spacing="1.4" fill="' + MAH + '"'));
    s += T(cx, y + 61, e(d.bride), DS + sz(d.bride, 19, 96) + ' fill="' + MAH + '"');
    // a bride's name with a descender (Fauzan, Ayu, Nugroho) reaches down to where the "&" is:
    // the "&" keeps its size and everything from it down moves 3 lower, into the room under the
    // times line (as the source has it, for names without one)
    const dy = /[fgjpqyz]/.test(String(d.bride)) ? 3 : 0;
    s += T(cx, y + 72 + dy, "&amp;", DS + ' font-size="10" fill="' + GOLD + '"');
    s += T(cx, y + 89 + dy, e(d.groom), DS + sz(d.groom, 19, 96) + ' fill="' + MAH + '"');
    s += minidiv(cx, y + 98 + dy, 26, GOLD);
    s += opt(t.longDate, T(cx, y + 110 + dy, e(t.longDate), CG + sz(t.longDate, 6, 96) + ' fill="' + MAH + '"'));
    s += opt(t.invite1, T(cx, y + 120 + dy, e(t.invite1), CG + ' font-size="4.4" fill="' + MAH + '"'));
    s += opt(t.invite2, T(cx, y + 126 + dy, e(t.invite2), CG + ' font-size="4.4" fill="' + MAH + '"'));
    s += opt(d.times, T(cx, y + 136 + dy, e(d.times), UI + ' font-size="2.9" letter-spacing=".8" fill="' + MAH + '"'));
    s += bouquet(x + 6, y + h - 6, 1, -1, 30) + bouquet(x + w - 6, y + h - 6, -1, -1, 30);
    return s;
  }

  // 2. save-the-date calendar (cream, mahogany border)
  function calendar(x, y) {
    const w = 66;
    const h = 100;
    const cx = x + w / 2;
    let s = piece(notch(x, y, w, h, 6), CREAM);
    s += inset(notch(x + 2.5, y + 2.5, w - 5, h - 5, 5), null, MAH, ".45");
    s += inset(notch(x + 4.2, y + 4.2, w - 8.4, h - 8.4, 4), null, GOLD, ".25", ".8 .7");
    s += opt(t.saveTheDate, T(cx, y + 17, e(t.saveTheDate), DS + ' font-size="9" fill="' + MAH + '"'));
    s += opt(t.calendarMonth, T(cx, y + 23.5, e(t.calendarMonth), UI + ' font-size="2.9" letter-spacing="1.2" fill="' + MAH + '"'));
    const gx = x + 8;
    const cw = (w - 16) / 7;
    t.weekdays.slice(0, 7).forEach((dn, i) => {
      s += T(gx + cw * (i + 0.5), y + 32, e(dn), UI + ' font-size="2.6" fill="' + MAH + '"');
    });
    s += line("M" + gx + " " + (y + 34) + "H" + (x + w - 8), GOLD, ".25");
    const cal = d.cal;
    if (cal) {
      for (let dnum = 1; dnum <= cal.days; dnum++) {
        const k = cal.first + dnum - 1;
        const col = k % 7;
        const row = Math.floor(k / 7);
        const tx = gx + cw * (col + 0.5);
        const ty = y + 41 + row * 8.2;
        if (dnum === cal.day) {
          s += sf(tx, ty - 1.1, 8.2);
          s += T(tx, ty, dnum, PF + ' font-size="3.4" font-weight="700" fill="' + CREAM + '"');
        } else {
          s += T(tx, ty, dnum, PF + ' font-size="3.2" fill="' + (col === 0 ? MAH : "#76543A") + '"');
        }
      }
    }
    s += T(cx, y + 93, e(d.couple), CG + sz(d.couple, 4.4, 54) + ' fill="' + MAH + '"');
    return s;
  }

  // 3. date block
  function dateBlock(x, y) {
    const w = 56;
    const h = 74;
    const cx = x + w / 2;
    let s = piece(notch(x, y, w, h, 5), CREAM);
    s += inset(notch(x + 2.5, y + 2.5, w - 5, h - 5, 4), null, MAH, ".45");
    if (d.cal) {
      s += T(cx, y + 33, d.cal.day, PF + ' font-size="26" fill="' + MAH + '"');
      s += T(cx, y + 48, e(d.month), DS + ' font-size="11" fill="' + MAH + '"');
    }
    s += minidiv(cx, y + 54, 16, GOLD);
    if (d.cal) s += T(cx, y + 66, d.cal.year, PF + ' font-size="10" letter-spacing=".6" fill="' + MAH + '"');
    return s;
  }

  // 4. monogram oval (mahogany)
  function monogram(cx, cy) {
    const rx = 30;
    const ry = 40;
    let s = piece(ellipse(cx, cy, rx, ry), MAH);
    s += inset(ellipse(cx, cy, rx - 3, ry - 3), null, CREAM, ".45");
    s += inset(ellipse(cx, cy, rx - 5, ry - 5), null, GOLD, ".3", ".9 .8");
    s += '<circle cx="' + cx + '" cy="' + (cy - ry + 3) + '" r="6.2" fill="' + MAH + '"/>' + sf(cx, cy - ry + 3, 10.5);
    s += T(cx - 8, cy - 3, e(d.i1), PF + ' font-style="italic" font-size="22" fill="' + CREAM + '"');
    s += T(cx, cy + 5, "&amp;", DS + ' font-size="11" fill="' + GOLD + '"');
    s += T(cx + 8, cy + 20, e(d.i2), PF + ' font-style="italic" font-size="22" fill="' + CREAM + '"');
    s += opt(d.dots, T(cx, cy + 31, e(d.dots), UI + ' font-size="2.6" letter-spacing=".9" fill="' + CREAM + '"'));
    return s;
  }

  // 5. name tag with a hole for a tassel + small ribbon (The Bride / The Groom)
  function nameTag(x, y, name, role, dark) {
    const w = 104;
    const h = 34;
    const bg = dark ? MAH : CREAM;
    const fg = dark ? CREAM : MAH;
    let s = piece(notch(x, y, w, h, 7), bg);
    s += inset(notch(x + 2.4, y + 2.4, w - 4.8, h - 4.8, 5.4), null, GOLD, ".3", ".9 .7");
    // tassel hole
    s += '<circle cx="' + (x + 9) + '" cy="' + (y + h / 2) + '" r="2.3" fill="#fff" stroke="' + CUT + '" stroke-width=".15"/>' +
      '<circle cx="' + (x + 9) + '" cy="' + (y + h / 2) + '" r="3.2" fill="none" stroke="' + GOLD + '" stroke-width=".4"/>';
    s += sf(x + 20, y + h / 2, 10);
    s += T(x + 60, y + 20, e(name), DS + sz(name, 14, 70) + ' fill="' + fg + '"');
    const rw = 38;
    const rx = x + w - rw - 4;
    const ry = y + h - 4;
    s += piece(ribbonPath(rx, ry, rw, 9), dark ? CREAM : MAH);
    s += T(rx + rw / 2, ry + 6.3, e(role), CG + sz(role, 5, 28) + ' fill="' + (dark ? MAH : CREAM) + '"');
    return s;
  }

  // 6. ribbons (txt raw)
  function ribbon(x, y, w, txt, dark, size) {
    const h = 16;
    const bg = dark ? MAH : CREAM;
    const fg = dark ? CREAM : MAH;
    let s = piece(ribbonPath(x, y, w, h), bg);
    s += line("M" + (x + 9) + " " + (y + 2.2) + "H" + (x + w - 9) + "M" + (x + 9) + " " + (y + h - 2.2) + "H" + (x + w - 9), GOLD, ".3");
    const fs = fitSize(txt, size || 8, w - 18);
    s += T(x + w / 2, f(y + h / 2 + fs * 0.33), e(txt), DS + ' font-size="' + fs + '" fill="' + fg + '"');
    return s;
  }

  // 7. vows booklet (outside of a folded card: left half = back, right half = front)
  function vows(x, y, who, dark) {
    const w = 132;
    const h = 94;
    const half = w / 2;
    const fg = dark ? CREAM : MAH;
    const fx = x + half; // front panel
    const cx = fx + half / 2;
    let s = piece(notch(x, y, w, h, 4), dark ? MAH : CREAM);
    // fold marks outside the card
    s += line("M" + fx + " " + (y - 6) + "V" + (y - 2) + "M" + fx + " " + (y + h + 2) + "V" + (y + h + 6), CUT, ".2");
    // back panel: small sunflower + date
    s += sf(x + half / 2, y + h / 2 - 4, 9);
    s += opt(d.dots, T(x + half / 2, y + h / 2 + 8, e(d.dots), UI + ' font-size="2.6" letter-spacing=".9" fill="' + fg + '"'));
    // front panel: arch frame
    s += inset(arch(fx + 7, y + 7, half - 14, h - 14), null, GOLD, ".35");
    s += inset(arch(fx + 9, y + 9, half - 18, h - 18), null, fg, ".2", ".8 .7");
    s += sf(cx, y + 17, 9);
    const whose = fill(t.vows[0] || "", { ...d.v, name: who });
    s += opt(whose, T(cx, y + 45, e(whose), DS + sz(whose, 10, 44) + ' fill="' + fg + '"'));
    s += opt(t.vows[1], T(cx, y + 60, e(t.vows[1] || ""), DS + ' font-size="15" fill="' + fg + '"'));
    s += bouquet(fx + 10, y + h - 10, 1, -1, 16) + bouquet(fx + half - 10, y + h - 10, -1, -1, 16);
    return s;
  }

  // 8. quote card (mahogany)
  function quoteCard(x, y) {
    const w = 88;
    const h = 120;
    const cx = x + w / 2;
    let s = piece(notch(x, y, w, h, 7), MAH);
    s += inset(notch(x + 3, y + 3, w - 6, h - 6, 5.5), null, GOLD, ".35");
    s += bouquet(x + 3, y + 3, 1, 1, 24);
    s += opt(t.quoteTitle, T(cx + 6, y + 30, e(t.quoteTitle), DS + ' font-size="8.2" fill="' + CREAM + '"'));
    s += minidiv(cx, y + 38, 22, GOLD);
    t.quote.forEach((l, i) => {
      s += opt(l, T(cx, y + 52 + i * 8, e(l), CG + ' font-size="5.4" fill="' + CREAM + '"'));
    });
    s += T(cx, y + 104, e(d.couple), PF + sz(d.couple, 4.4, 76, 0.6) + ' letter-spacing=".6" fill="' + CREAM + '"');
    return s;
  }

  // 8b. verse card (cream): the Arabic bismillah, the verse and its reference (or the plain lines)
  function verseCard(x, y) {
    const w = 182;
    const h = 88;
    const cx = x + w / 2;
    let s = piece(notch(x, y, w, h, 7), CREAM);
    s += inset(notch(x + 2.5, y + 2.5, w - 5, h - 5, 5.5), null, MAH, ".45");
    s += inset(notch(x + 4.3, y + 4.3, w - 8.6, h - 8.6, 4.5), null, GOLD, ".25", ".8 .7");
    s += bouquet(x + 5, y + 5, 1, 1, 20) + bouquet(x + w - 5, y + h - 5, -1, -1, 20);
    if (d.bismillah) {
      s += opt(t.bismillah, T(cx, y + 19, e(t.bismillah), 'font-family="Amiri,serif" font-weight="700" font-size="8.5" direction="rtl" fill="' + MAH + '"'));
    }
    t.verse.forEach((l, i) => {
      s += opt(l, T(cx, y + 33 + i * 8, e(l), CG + ' font-size="5.2" fill="' + MAH + '"'));
    });
    s += minidiv(cx, y + 70, 18, GOLD);
    s += opt(t.verseRef, T(cx, y + 79, e(t.verseRef), UI + ' font-size="2.9" letter-spacing="1" fill="' + MAH + '"'));
    return s;
  }

  // 9. printed "wax seal" stickers
  function seal(cx, cy) {
    const mono = e(d.i1) + '<tspan font-family="Dancing Script,cursive" font-size="6" font-style="normal"> &amp; </tspan>' + e(d.i2);
    let s =
      '<path d="' + wavyCircle(cx, cy, 15, 9, 0.9) + '" fill="url(#wax)" stroke="' + CUT + '" stroke-width=".15"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="10.5" fill="none" stroke="#9C6F22" stroke-width=".5" opacity=".7"/>' +
      '<circle cx="' + (cx - 0.25) + '" cy="' + (cy - 0.25) + '" r="10.5" fill="none" stroke="#F6D88E" stroke-width=".35" opacity=".8"/>';
    s += T(cx + 0.25, cy + 3.3, mono, PF + ' font-style="italic" font-size="9" fill="#8A5E1A"');
    s += T(cx, cy + 3, mono, PF + ' font-style="italic" font-size="9" fill="#F3D27C"');
    return s;
  }

  // 11. bride / groom profile card with parents
  function profile(x, y, p, dark) {
    const w = 90;
    const h = 124;
    const cx = x + w / 2;
    const fg = dark ? CREAM : MAH;
    let s = piece(arch(x, y, w, h), dark ? MAH : WHITE);
    s += inset(arch(x + 4, y + 4, w - 8, h - 8), null, dark ? GOLD : MAH, dark ? ".3" : ".4", dark ? ".9 .7" : null);
    s += sf(cx, y + 15, 11);
    s += opt(p.role, T(cx, y + 32, e(p.role), CG + ' font-size="4.6" fill="' + fg + '"'));
    s += T(cx, y + 48, e(p.short), DS + sz(p.short, 15, 70) + ' fill="' + fg + '"');
    s += opt(p.full, T(cx, y + 58, e(p.full), PF + sz(p.full, p.full.length > 26 ? 3.3 : 4, 74) + ' fill="' + fg + '"'));
    s += minidiv(cx, y + 65, 20, GOLD);
    p.lines.forEach((l, i) => {
      s += T(cx, y + 74 + i * 7, e(l), CG + sz(l, 4.3, 74) + ' fill="' + fg + '"');
    });
    s += bouquet(x + 5, y + h - 5, 1, -1, 22) + bouquet(x + w - 5, y + h - 5, -1, -1, 22);
    return s;
  }

  // 12. event details (white): one column per event, the venue below
  function eventCard(x, y) {
    const w = 186;
    const h = 84;
    const cx = x + w / 2;
    let s = piece(notch(x, y, w, h, 7), WHITE);
    s += inset(notch(x + 2.5, y + 2.5, w - 5, h - 5, 5.5), null, MAH, ".45");
    s += inset(notch(x + 4.3, y + 4.3, w - 8.6, h - 8.6, 4.5), null, GOLD, ".25", ".8 .7");
    s += bouquet(x + 5, y + 5, 1, 1, 22) + bouquet(x + w - 5, y + 5, -1, 1, 22);
    s += opt(d.dayDate, T(cx, y + 18, e(d.dayDate), DS + sz(d.dayDate, 9.5, 140) + ' fill="' + MAH + '"'));
    const cols = d.events.length === 2 ? [cx - 42, cx + 42] : d.events.length === 1 ? [cx] : [];
    cols.forEach((colX, i) => {
      const ev = d.events[i];
      s += opt(ev.label, T(colX, y + 33, e(ev.label), PF + ' font-size="5.2" fill="' + MAH + '"'));
      s += opt(ev.time, T(colX, y + 41, e(ev.time), UI + ' font-size="3.4" letter-spacing=".6" fill="' + MAH + '"'));
    });
    if (cols.length === 2) s += line("M" + cx + " " + (y + 27) + "V" + (y + 44), GOLD, ".35");
    s += minidiv(cx, y + 52, 34, GOLD);
    s += opt(d.venue, T(cx, y + 62, e(d.venue), PF + sz(d.venue, 4.4, 170) + ' fill="' + MAH + '"'));
    s += opt(d.address, T(cx, y + 70, e(d.address), CG + sz(d.address, 4.4, 170) + ' fill="' + MAH + '"'));
    return s;
  }

  // 13. RSVP (cream)
  function rsvp(x, y) {
    const w = 122;
    const h = 58;
    const cx = x + w / 2;
    let s = piece(notch(x, y, w, h, 6), CREAM);
    s += inset(notch(x + 2.5, y + 2.5, w - 5, h - 5, 4.8), null, MAH, ".4");
    s += sf(x + 13, y + 13, 9);
    const [title, yes, no] = t.rsvp;
    const [nameLbl, guestsLbl] = t.rsvpFields;
    s += opt(title, T(cx + 4, y + 15, e(title), DS + ' font-size="8" fill="' + MAH + '"'));
    const L = x + 10;
    const R = x + w - 10;
    s += opt(nameLbl, '<text x="' + L + '" y="' + (y + 29) + '" ' + CG + ' font-size="4.6" fill="' + MAH + '">' + e(nameLbl) + "</text>");
    s += line("M" + (L + 13) + " " + (y + 29.5) + "H" + R, GOLD, ".35", ".5 .6");
    [[L, yes], [L + 34, no]].forEach((c) => {
      s += '<rect x="' + c[0] + '" y="' + (y + 36) + '" width="3.6" height="3.6" rx=".7" fill="none" stroke="' + MAH + '" stroke-width=".3"/>' +
        '<text x="' + (c[0] + 5.4) + '" y="' + (y + 39.4) + '" ' + CG + ' font-size="4.6" fill="' + MAH + '">' + e(c[1]) + "</text>";
    });
    s += opt(guestsLbl, '<text x="' + L + '" y="' + (y + 50) + '" ' + CG + ' font-size="4.6" fill="' + MAH + '">' + e(guestsLbl) + "</text>");
    s += line("M" + (L + 26) + " " + (y + 50.5) + "H" + (L + 50), GOLD, ".35", ".5 .6");
    return s;
  }

  // 14. thank-you card (mahogany)
  function thanks(x, y) {
    const w = 60;
    const h = 58;
    const cx = x + w / 2;
    let s = piece(notch(x, y, w, h, 6), MAH);
    s += inset(notch(x + 2.5, y + 2.5, w - 5, h - 5, 4.8), null, GOLD, ".3", ".9 .7");
    s += sf(cx, y + 12, 9);
    s += opt(t.thanks[0], T(cx, y + 29, e(t.thanks[0] || ""), DS + ' font-size="10" fill="' + CREAM + '"'));
    s += opt(t.thanks[1], T(cx, y + 40, e(t.thanks[1] || ""), DS + ' font-size="10" fill="' + CREAM + '"'));
    // wrapped names go down from under "you" (its descender reaches about y + 43) toward the frame
    s += textAt(cx, y + 50, e(d.couple), PF + sz(d.couple, 3.2, 50, 0.4) + ' letter-spacing=".4" fill="' + CREAM + '"', { down: y + 46.6 });
    return s;
  }

  // 15. photo frame (instant-photo style); img is a url or "" for the empty frame; caption raw
  function polaroid(x, y, img, caption, bg) {
    const w = 86;
    const h = 104;
    const px = x + 5;
    const py = y + 5;
    const pw = w - 10;
    let s = piece(notch(x, y, w, h, 1.5), bg);
    if (img) {
      s += '<image href="' + e(img) + '" x="' + px + '" y="' + py + '" width="' + pw + '" height="' + pw + '" preserveAspectRatio="xMidYMid slice"/>';
    } else {
      s += '<rect x="' + px + '" y="' + py + '" width="' + pw + '" height="' + pw + '" fill="#EFE6DA"/>';
      s += sf(x + w / 2, py + pw / 2 - 5, 16);
      s += opt(t.photoHint, T(x + w / 2, py + pw / 2 + 12, e(t.photoHint), CG + ' font-size="3.4" fill="' + MAH + '" opacity=".75"'));
    }
    s += T(x + w / 2, y + h - 9, e(caption), DS + sz(caption, 8, 76) + ' fill="' + MAH + '"');
    return s;
  }

  // 16. sunflower "SAH!" badge (the text shrinks when it is longer than SAH!)
  function sahBadge(cx, cy) {
    let s = '<circle cx="' + cx + '" cy="' + cy + '" r="33" fill="none" stroke="' + CUT + '" stroke-width=".15" stroke-dasharray="1.5 1.2"/>';
    s += sf(cx, cy, 66);
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="10.4" fill="#5E4230" stroke="#F4B731" stroke-width=".5"/>';
    const n = [...t.sah].length;
    const size = n > 4 ? f((7.2 * 4) / n) : 7.2;
    s += opt(t.sah, T(cx, cy + (n > 4 ? f(size * 0.361) : 2.6), e(t.sah), PF + ' font-weight="700" font-size="' + size + '" letter-spacing=".3" fill="' + CREAM + '"'));
    return s;
  }

  // 17. "Just Married" scalloped badge
  function justMarried(cx, cy) {
    let s = piece(wavyCircle(cx, cy, 28, 12, 0.9), MAH);
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="23.5" fill="none" stroke="' + GOLD + '" stroke-width=".3" stroke-dasharray=".9 .7"/>';
    s += sf(cx, cy - 15, 9);
    s += opt(t.justMarried[0], T(cx, cy - 1, e(t.justMarried[0] || ""), DS + ' font-size="8" fill="' + CREAM + '"'));
    s += opt(t.justMarried[1], T(cx, cy + 9, e(t.justMarried[1] || ""), DS + ' font-size="10" fill="' + CREAM + '"'));
    s += opt(d.dots, T(cx, cy + 16.5, e(d.dots), UI + ' font-size="2.5" letter-spacing=".8" fill="' + CREAM + '"'));
    return s;
  }

  // 18. small tags: Suami / Istri
  function miniTag(x, y, txt, dark) {
    const w = 86;
    const h = 26;
    const fg = dark ? CREAM : MAH;
    let s = piece(notch(x, y, w, h, 5), dark ? MAH : CREAM);
    s += inset(notch(x + 2.2, y + 2.2, w - 4.4, h - 4.4, 3.8), null, GOLD, ".3", ".9 .7");
    s += '<circle cx="' + (x + 8) + '" cy="' + (y + h / 2) + '" r="2" fill="#fff" stroke="' + CUT + '" stroke-width=".15"/>' +
      '<circle cx="' + (x + 8) + '" cy="' + (y + h / 2) + '" r="2.9" fill="none" stroke="' + GOLD + '" stroke-width=".4"/>';
    s += sf(x + 17, y + h / 2, 8);
    s += opt(txt, T(x + 52, y + 16.5, e(txt), DS + sz(txt, 11, 58) + ' fill="' + fg + '"'));
    return s;
  }

  const coupleDate = d.couple + (d.date ? ", " + d.date : "");
  return {
    sheet1: () =>
      mainCard(12, 12) + calendar(138, 12) + dateBlock(143, 120) + monogram(171, 242) +
      nameTag(12, 200, d.bride, t.roles[0] || "", false) + nameTag(12, 246, d.groom, t.roles[1] || "", true),
    sheet2: () =>
      vows(39, 16, d.bride, true) + vows(39, 124, d.groom, false) +
      ribbon(30, 232, 150, t.roles[0] || "", false, 9) + ribbon(30, 254, 150, t.roles[1] || "", true, 9),
    sheet3: () =>
      quoteCard(14, 14) +
      ribbon(14, 148, 182, t.ribbonText, true, 8) +
      ribbon(14, 172, 182, coupleDate, false, 8) +
      seal(130, 40) + seal(170, 40) + seal(130, 82) + seal(170, 82) + seal(130, 124) + seal(170, 124) +
      verseCard(14, 198),
    sheet4: () =>
      profile(12, 12, d.brideInfo, false) + profile(108, 12, d.groomInfo, true) +
      eventCard(12, 146) + rsvp(12, 238) + thanks(140, 238),
    sheet5: () =>
      polaroid(14, 14, d.photo1, d.couple, WHITE) +
      polaroid(110, 14, d.photo2, d.date, CREAM) +
      sahBadge(54, 160) + justMarried(156, 160) +
      miniTag(14, 204, t.wife, false) + miniTag(110, 204, t.husband, true) +
      ribbon(14, 246, 182, t.alhamdulillah, false, 9),
    sheet6: () => liner({ bg: MAH, gold: GOLD }),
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
  const up = (s) => String(s || "").toLocaleUpperCase("id");
  const v = {
    ...textVars(project, lang),
    dayDateEn: en ? en.long : "",
    month: own ? own.month : "",
    MONTH: own ? up(own.month) : "",
    MONTH_EN: en ? up(en.month) : "",
    year: own ? String(own.year) : "",
  };
  const religious = project.religious || {};
  const islamic = !!religious.islamic;
  const one = (k) => fill(texts[`props.${k}`], v).trim();
  const many = (k) => list(texts[`props.${k}`]).map((s) => fill(s, v));
  const t = {
    weddingOf: one("weddingOf"), longDate: one("longDate"), invite1: one("invite1"), invite2: one("invite2"),
    saveTheDate: one("saveTheDate"), calendarMonth: one("calendarMonth"), weekdays: many("weekdays"),
    roles: many("roles"), vows: list(texts["props.vows"]), quoteTitle: one("quoteTitle"), quote: many("quote"),
    ribbonText: one("ribbonText"), bismillah: one("bismillah"),
    verse: islamic ? many("verse") : many("versePlain"), verseRef: islamic ? one("verseRef") : one("verseRefPlain"),
    rsvp: many("rsvp"), rsvpFields: many("rsvpFields"), thanks: many("thanks"), photoHint: one("photoHint"),
    sah: islamic ? one("sah") : one("sahPlain"), justMarried: many("justMarried"),
    alhamdulillah: islamic ? one("alhamdulillah") : one("alhamdulillahPlain"), wife: one("wife"), husband: one("husband"),
  };

  const couple = project.couple || {};
  const bride = String((couple.bride && couple.bride.short) || "");
  const groom = String((couple.groom && couple.groom.short) || "");
  const initial = (s) => up(Array.from(String(s).trim())[0] || "");
  const parents = list(texts["props.parents"]);
  const info = (p, role) => {
    p = p || {};
    const full = [String(p.full || "").trim(), String(p.title || "").trim()].filter(Boolean).join(", ") || String(p.short || "");
    const father = String(p.father || "").trim();
    const mother = String(p.mother || "").trim();
    const lines = [];
    if (father || mother) {
      if (String(p.relation || "").trim()) lines.push(fill(parents[0] || "", { ...v, relation: String(p.relation).trim() }));
      if (father) lines.push(fill(parents[1] || "", { ...v, name: father }));
      if (mother) lines.push((father && parents[3] ? parents[3] + " " : "") + fill(parents[2] || "", { ...v, name: mother }));
    }
    return { role, short: String(p.short || ""), full, lines: lines.filter((l) => l.trim()) };
  };

  // the events the props know, in the project's order
  const known = (project.events || []).filter((ev) => ev && (ev.type === "akad" || ev.type === "resepsi"));
  const times = known
    .filter((ev) => String(ev.start || "").trim())
    .map((ev) => `${(many("times")[ev.type === "akad" ? 0 : 1] || "").trim()} ${String(ev.start).trim()}`.trim())
    .join(" · ");
  const events = known.slice(0, 2).map((ev, i, all) => {
    const start = clock(ev.start);
    const end = clock(ev.end);
    const tpl = end ? texts["props.timeRange"] : i === all.length - 1 ? texts["props.timeOpen"] : texts["props.time"];
    return { label: one(ev.type), time: start ? fill(tpl, { ...v, start, end }).trim() : "" };
  });
  const place = known.find((ev) => ev.type === "resepsi" && ev.venue) || known.find((ev) => ev.venue) || {};

  // photos: the chosen file, else the first (second) photo, else the empty frame
  const photos = Array.isArray(project.photos) ? project.photos : [];
  const asset = (file) => (file && ctx.assetUrl ? ctx.assetUrl(file) : "");
  const photoFor = (key, idx) => {
    const value = o[key];
    if (value === "none") return "";
    if (!value) return asset(photos[idx]);
    if (photos.includes(value)) return asset(value);
    warnings.push(`Photo ${value} isn't one of this couple's photos: frame ${idx + 1} prints empty`);
    return "";
  };

  const d = {
    t, v, bride, groom, couple: `${bride} & ${groom}`, i1: initial(bride), i2: initial(groom),
    cal: calendarOf(iso), month: v.month, dots: v.dots, date: v.date, dayDate: v.dayDate, times, events,
    venue: String(place.venue || "").trim(), address: String(place.address || "").trim(),
    brideInfo: info(couple.bride, t.roles[0] || ""), groomInfo: info(couple.groom, t.roles[1] || ""),
    bismillah: !!religious.bismillah,
    photo1: photoFor("photo1", 0), photo2: photoFor("photo2", 1),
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
  id: "keepsake-props",
  kind: "extra",
  name: "Keepsake props",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: [{ id: "a4", w: W, h: H }],
  bleed: false,
  stocks: ["ivory"],
  options: OPTIONS,
  textKeys: [
    "props.weddingOf", "props.longDate", "props.invite1", "props.invite2", "props.times", "props.saveTheDate", "props.calendarMonth",
    "props.weekdays", "props.roles", "props.vows", "props.quoteTitle", "props.quote", "props.ribbonText", "props.bismillah",
    "props.verse", "props.verseRef", "props.versePlain", "props.verseRefPlain", "props.parents", "props.akad", "props.resepsi",
    "props.time", "props.timeOpen", "props.timeRange", "props.rsvp", "props.rsvpFields", "props.thanks", "props.photoHint",
    "props.sah", "props.sahPlain", "props.justMarried", "props.alhamdulillah", "props.alhamdulillahPlain", "props.wife", "props.husband",
  ],
  render,
};
