// Pure ES module: usable from Node and the browser.
// The Sunflower keepsake set: 24 printable pieces packed several to a sheet, the vow booklets
// printed both sides, and a sheet of envelope liner paper. Moved from
// collection/keepsake-print.html (the drawing from keepsake-collection.html).
import { dateWords } from "../../../shared/dates.js";
import { firstDate } from "../../../shared/events.js";
import { pack } from "../../../shared/pack.js";
import SAMPLES from "../texts.js";
import {
  K, r, esc, tx, rr, arch, scallop, label, bookmarkShape, tagShape, ellipseP, petalDie, wavyOval, deckle,
  paper as paperArt, deboss as debossArt, foilLine, line, buildDefs, use, sprig, divider, monoPY, icon, wreath, vine,
  seal, photo as photoArt,
} from "../art.js";

const PAPERS = [
  { id: "a4", w: 210, h: 297 },
  { id: "f4", w: 215, h: 330 },
  { id: "a3", w: 297, h: 420 },
];

// [key, label, default count, kind]; kind "duplex" = folded booklet, "full" = whole sheet
const LIST = [
  ["Main stationery", [
    ["invitation", "Main invitation", 1],
    ["saveDate", "Save the date", 1],
    ["loveStory", "Our love story", 1],
    ["details", "Wedding details", 1],
    ["order", "Order of the day", 1],
    ["rsvp", "RSVP", 1],
    ["venue", "Venue and directions", 1],
  ]],
  ["Romantic keepsakes", [
    ["hisBook", "His vows booklet", 1, "duplex"],
    ["herBook", "Her vows booklet", 1, "duplex"],
    ["letter", "A letter to my love", 1],
    ["promise", "Our promise", 1],
    ["thanks", "Thank you", 1],
    ["quote", "Wedding quote", 1],
  ]],
  ["Table and photographs", [
    ["monogram", "Couple monogram", 1],
    ["bride", "Bride name card", 1],
    ["groom", "Groom name card", 1],
    ["menu", "Menu", 1],
    ["polaroid", "Photo card", 1],
    ["archFrame", "Arch photo frame", 1],
    ["cameo", "Cameo photo frame", 1],
  ]],
  ["For the guests", [
    ["favorTag", "Favor tag", 4],
    ["bookmark", "Bookmark", 1],
    ["sticker", "Wax seal sticker", 20],
    ["liner", "Envelope liner paper", 1, "full"],
  ]],
];
const ITEMS = LIST.flatMap(([group, items]) =>
  items.map(([key, lbl, n, kind]) => (kind ? { key, label: lbl, group, default: n, kind } : { key, label: lbl, group, default: n })),
);
const LABEL = Object.fromEntries(ITEMS.map((it) => [it.key, it.label]));

const OPTIONS = [
  { key: "counts", label: "How many of each", type: "counts", default: Object.fromEntries(ITEMS.map((it) => [it.key, it.default])), items: ITEMS },
  { key: "gap", label: "Gap between pieces (mm)", type: "choice", default: 4, choices: [2, 4, 8] },
  { key: "rotate", label: "Turn pieces sideways to fit more", type: "bool", default: false },
  { key: "cut", label: "Cut lines", type: "bool", default: true },
  { key: "margin", label: "Keep a 5 mm printer margin", type: "bool", default: true },
];

function optionsWithDefaults(given) {
  const o = given || {};
  const out = {};
  for (const opt of OPTIONS) out[opt.key] = opt.key in o ? o[opt.key] : opt.default;
  const counts = {};
  const own = (o.counts && typeof o.counts === "object") ? o.counts : {};
  for (const it of ITEMS) {
    const n = Math.round(Number(it.key in own ? own[it.key] : it.default));
    counts[it.key] = Number.isFinite(n) ? Math.max(0, Math.min(200, n)) : it.default;
  }
  out.counts = counts;
  out.gap = [2, 4, 8].includes(Number(out.gap)) ? Number(out.gap) : 4;
  out.rotate = !!out.rotate;
  out.cut = !!out.cut;
  out.margin = !!out.margin;
  return out;
}

/* ---------- dates: words from shared/dates.js, calendar math here ---------- */
function D(iso) {
  const w = dateWords(iso, "en");
  if (!w) return { y: 0, m: 0, d: 0, first: 0, dim: 0, long: "", short: "", dots: "", month: "", dayWords: "", yearWords: "" };
  const m = Number(String(iso).slice(5, 7));
  return {
    y: w.year,
    m,
    d: w.day,
    first: new Date(Date.UTC(w.year, m - 1, 1)).getUTCDay(),
    dim: new Date(Date.UTC(w.year, m, 0)).getUTCDate(),
    long: w.long,
    short: w.short,
    dots: w.dots,
    month: w.month + " " + w.year,
    dayWords: w.dayWords,
    yearWords: w.yearWords,
  };
}

/* ---------- texts may be edited by hand: accept lists of rows or of lines ---------- */
function rows(v) {
  if (!Array.isArray(v)) return [];
  return v.map((row) => (Array.isArray(row) ? row.map((x) => String(x == null ? "" : x)) : [String(row == null ? "" : row)]));
}
function lines(v) {
  if (Array.isArray(v)) return v.map((x) => String(x == null ? "" : x));
  return v ? String(v).split("\n") : [];
}

// Everything the pieces read, from the project (the old CFG).
function details(ctx) {
  const project = ctx.project || {};
  const events = Array.isArray(project.events) ? project.events : [];
  const couple = project.couple || {};
  const of = (type) => events.find((e) => e && e.type === type);
  const akad = of("akad");
  const resepsi = of("resepsi");
  const place = resepsi && resepsi.venue ? resepsi : events.find((e) => e && e.venue) || resepsi || {};
  const qrEvent = resepsi && resepsi.qr ? resepsi : events.find((e) => e && e.qr);
  const asset = (f) => (f && ctx.assetUrl ? ctx.assetUrl(f) : "");
  const photos = Array.isArray(project.photos) ? project.photos : [];
  const texts = ctx.texts || {};
  const bride = String((couple.bride && couple.bride.short) || "");
  const groom = String((couple.groom && couple.groom.short) || "");
  return {
    // names arrive escaped: the drawing puts them into markup as they are
    bride: esc(bride),
    groom: esc(groom),
    initials: [esc(bride.charAt(0)), esc(groom.charAt(0))],
    date: firstDate(events),
    rsvpBy: project.rsvpBy || "",
    akad: akad ? String(akad.start || "") : "",
    resepsi: resepsi ? String(resepsi.start || "") : "",
    venue: String(place.venue || ""),
    address: String(place.address || ""),
    qr: qrEvent ? asset(qrEvent.qr) : "",
    photos: [0, 1, 2].map((i) => asset(photos[i])),
    schedule: rows(texts.schedule),
    menu: rows(texts.menu),
    promises: rows(texts.promises),
    quote: lines(texts.quote),
    loveStory: lines(texts.loveStory),
    venueMap: lines(texts.venueMap).slice(0, 4),
  };
}

/* ---------- the pieces (each { w, h, svg, die } in mm) ---------- */
function cardsFor(cf) {
  // print sheets are plain: real paper, no simulated grain or texture
  const paper = (d, fill, tex) => paperArt(d, fill, tex, true);
  const deboss = (d, w) => debossArt(d, w, true);
  let uid = 0; // photo clip ids, counted per render
  const photo = (x, y, w, h, idx, shapeD) => photoArt(x, y, w, h, cf.photos[idx], "ph" + ++uid, shapeD, true);
  const DT = D(cf.date);
  const RB = D(cf.rsvpBy);
  const INI = cf.initials;
  var P = {};


  // 1. Main invitation: arch, mahogany, foil border, hand-coloured sunflower
  P.invitation = function () {
    var w = 127, h = 178, cx = w / 2, d = DT,
      s = paper(arch(0, 0, w, h, 2.5), K.mah);
    s += foilLine(arch(5, 5, w - 10, h - 10, 1.5), 0.6);
    s += foilLine(arch(7, 7, w - 14, h - 14, 0.8), 0.18);
    s += '<g color="' + K.lg + '">';
    s += use("lMf", cx - 19, 53, 30, { rot: 196 }) + use("lMf", cx + 19, 51, 28, { rot: -18 });
    s += '<path d="M' + (cx + 4) + ' 46Q' + (cx + 16) + " 40 " + (cx + 22) + ' 30" fill="none" stroke="' + K.stem + '" stroke-width=".4"/>' + use("bMf", cx + 23, 26, 11, { rot: 28 });
    s += use("hWf", cx, 38, 42);
    s += "</g>";
    s += tx(cx, 74, "Together with their families", { it: 1, s: 4, c: K.ivo, op: 0.9 });
    s += tx(cx, 95, cf.bride, { f: "s", s: 17, c: K.ivo });
    s += tx(cx, 104.5, "&amp;", { it: 1, s: 7, c: "url(#foil)" });
    s += tx(cx, 121, cf.groom, { f: "s", s: 17, c: K.ivo });
    s += tx(cx, 130.5, "invite you to celebrate their marriage", { it: 1, s: 4, c: K.ivo, op: 0.9 });
    s += divider(cx, 137, 22, K.ant, "hWs");
    s += tx(cx, 146, d.dayWords, { s: 4.6, c: K.ivo, w: 500 });
    s += tx(cx, 152, d.yearWords, { s: 4.6, c: K.ivo, w: 500 });
    var when = cf.akad ? "Akad nikah at " + esc(cf.akad) + ", resepsi at " + esc(cf.resepsi) : "Resepsi at " + esc(cf.resepsi);
    s += tx(cx, 160, when, { it: 1, s: 3.6, c: K.ivo, op: 0.85 });
    s += tx(cx, 165.5, esc(cf.venue), { it: 1, s: 3.6, c: K.ivo, op: 0.85 });
    return { w: w, h: h, svg: s, die: arch(0, 0, w, h, 2.5) };
  };

  // 2. Save the date: scalloped ivory calendar
  P.saveDate = function () {
    var w = 105, h = 148, cx = w / 2, d = DT, die = scallop(1.4, 1.4, w - 2.8, h - 2.8, 2.6),
      s = paper(die, K.ivo, "linen");
    s += line(rr(7, 7, w - 14, h - 14, 1), K.mah, 0.3);
    s += line(rr(8.4, 8.4, w - 16.8, h - 16.8, 0.6), K.ant, 0.15);
    s += tx(cx, 30, "Save the date", { f: "s", s: 12.5, c: K.mah });
    s += tx(cx, 40, d.month, { it: 1, s: 5, c: K.ink });
    var gx = 16, cw = (w - 32) / 7, letters = ["S", "M", "T", "W", "T", "F", "S"];
    letters.forEach(function (l, i) {
      s += tx(gx + cw * (i + 0.5), 51, l, { it: 1, s: 3.4, c: K.ink, op: 0.7 });
    });
    s += line("M" + gx + " 54H" + (w - gx), K.ant, 0.2);
    for (var n = 1; n <= d.dim; n++) {
      var k = d.first + n - 1, col = k % 7, row = Math.floor(k / 7), x = gx + cw * (col + 0.5), y = 62.5 + row * 9;
      if (n === d.d) {
        s += '<ellipse cx="' + r(x) + '" cy="' + r(y - 1.3) + '" rx="4.4" ry="3.9" fill="none" stroke="' + K.sun + '" stroke-width=".5" transform="rotate(-12 ' + r(x) + " " + r(y - 1.3) + ')"/>';
        s += use("hWs", x + 4.2, y - 5.2, 5);
        s += tx(x, y, n, { s: 4.2, c: K.mah, w: 600 });
      } else s += tx(x, y, n, { s: 3.9, c: K.ink, op: col === 0 ? 1 : 0.82 });
    }
    s += divider(cx, 119, 18, K.ant);
    s += tx(cx, 131, cf.bride + " &amp; " + cf.groom, { f: "s", s: 9, c: K.mah });
    s += tx(cx, 139, "Formal invitation to follow", { it: 1, s: 3.4, c: K.ink, op: 0.75 });
    return { w: w, h: h, svg: s, die: die };
  };

  // 3. Our love story: scrapbook page
  P.loveStory = function () {
    var w = 148, h = 105, d = DT, s = paper(rr(0, 0, w, h, 1.5), K.ivo, "linen");
    s += '<g transform="rotate(-3 36 44)">';
    s += '<path d="' + rr(10, 11, 52, 66, 0.4) + '" fill="#FCF9F2" stroke="#D8CBB5" stroke-width=".15"/>';
    s += photo(13, 14, 46, 50, 0);
    s += tx(36, 72.5, "where it all began", { f: "s", s: 4.6, c: K.mah });
    s += "</g>";
    s += '<rect x="4" y="9" width="18" height="6" fill="' + K.mus + '" opacity=".42" transform="rotate(-38 13 12)"/>';
    s += '<rect x="50" y="5" width="18" height="6" fill="' + K.mus + '" opacity=".42" transform="rotate(32 59 8)"/>';
    s += use("hWs", 22, 92, 10, { sy: 0.55 });
    s += tx(106, 22, "Our love story", { f: "s", s: 11, c: K.mah });
    s += tx(106, 31, "Two paths, one sunrise. Every chapter", { it: 1, s: 3.6, c: K.ink });
    s += tx(106, 36, "of ours has led to this page", { it: 1, s: 3.6, c: K.ink });
    s += line("M80 45V93", K.ant, 0.25);
    // the timeline lines come from texts.loveStory; the last one carries the wedding date
    var story = cf.loveStory.slice(0, 4), last = story.length - 1;
    var items = story.map(function (t, i) {
      return i === last ? [esc(t), d.short] : [esc(t)];
    });
    items.forEach(function (it, i) {
      var y = 48 + i * 14.5;
      s += '<circle cx="80" cy="' + (y - 1.3) + '" r="2.2" fill="' + K.ivo + '"/>' + use(i === last ? "hWs" : "hIs", 80, y - 1.3, 5.2, { c: K.mah });
      s += tx(86, y, it[0], { s: 4.3, c: K.ink, a: "start", w: 500 });
      if (it[1]) s += tx(138, y, it[1], { it: 1, s: 3.6, c: K.mah, a: "end" });
      else s += tx(122.5, y, "20", { it: 1, s: 3.6, c: K.ink, op: 0.7, a: "end" }) + line("M123.5 " + (y + 0.6) + "H138", K.ant, 0.2);
      if (i < last) s += tx(86, y + 5, "written by hand", { it: 1, s: 2.9, c: K.ink, op: 0.55, a: "start" });
    });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };

  // 4. Wedding details: debossed linen card
  P.details = function () {
    var w = 127, h = 178, cx = w / 2, d = DT, rb = RB, s = paper(rr(0, 0, w, h, 2), K.ivo, "linen");
    s += deboss(rr(7, 7, w - 14, h - 14, 1), 0.5);
    s += sprig(cx, 41, 0.44, 0, { head: "hI", c: K.mah, bud: false });
    s += tx(cx, 50, "The details", { f: "s", s: 11, c: K.mah });
    s += tx(cx, 63, "When", { it: 1, s: 3.6, c: K.mah });
    s += tx(cx, 70, d.long, { s: 5, c: K.ink, w: 500 });
    if (cf.akad) {
      s += tx(cx - 24, 82, "Akad nikah", { it: 1, s: 3.6, c: K.mah }) + tx(cx - 24, 91, esc(cf.akad), { s: 7, c: K.ink, w: 500 });
      s += tx(cx + 24, 82, "Resepsi", { it: 1, s: 3.6, c: K.mah }) + tx(cx + 24, 91, esc(cf.resepsi), { s: 7, c: K.ink, w: 500 });
      s += line("M" + cx + " 78V93", K.ant, 0.2);
    } else {
      // resepsi only: one centred column where the two used to sit
      s += tx(cx, 82, "Resepsi", { it: 1, s: 3.6, c: K.mah }) + tx(cx, 91, esc(cf.resepsi), { s: 7, c: K.ink, w: 500 });
    }
    var addr = String(cf.address), cut = addr.indexOf(", ", Math.min(18, addr.length - 1));
    s += tx(cx, 106, "Where", { it: 1, s: 3.6, c: K.mah });
    s += tx(cx, 113, esc(cf.venue), { s: 4.8, c: K.ink, w: 500 });
    s += tx(cx, 119.5, esc(cut > 0 ? addr.slice(0, cut) : addr), { it: 1, s: 4, c: K.ink });
    if (cut > 0) s += tx(cx, 125, esc(addr.slice(cut + 2)), { it: 1, s: 4, c: K.ink });
    s += tx(cx, 139, "Kindly reply by", { it: 1, s: 3.6, c: K.mah });
    s += tx(cx, 146, rb.long, { s: 4.6, c: K.ink, w: 500 });
    s += divider(cx, 156, 16, K.ant);
    s += tx(cx, 166, cf.bride + " &amp; " + cf.groom, { f: "s", s: 7, c: K.mah });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 2) };
  };

  // 5. Order of the day: tall card with icon timeline
  P.order = function () {
    var w = 99, h = 210, d = DT, s = paper(rr(0, 0, w, h, 1.5), K.ivo);
    s += line(rr(5, 5, w - 10, h - 10, 0.8), K.ant, 0.2);
    s += use("hWs", w / 2, 19, 9);
    s += tx(w / 2, 34, "Order of the day", { f: "s", s: 10, c: K.mah });
    s += tx(w / 2, 42, d.long, { it: 1, s: 3.6, c: K.ink, op: 0.8 });
    var list = cf.schedule.slice(0, 6), step = Math.min(29, 138 / Math.max(1, list.length)), y0 = 62;
    s += line("M33 " + (y0 - 6) + "V" + r(y0 + step * (list.length - 1) + 6), K.ant, 0.22);
    list.forEach(function (it, i) {
      var y = y0 + i * step;
      s += '<circle cx="33" cy="' + y + '" r="4.6" fill="' + K.ivo + '" stroke="' + K.ant + '" stroke-width=".22"/>';
      s += icon(i % 5, 33, y, K.mah);
      s += tx(25, y + 1.4, esc(it[0]), { s: 4.4, c: K.ink, a: "end", w: 500 });
      s += tx(41, y + 0.4, esc(it[1]), { s: 4.4, c: K.ink, a: "start", w: 500 });
      if (it[2]) s += tx(41, y + 5.6, esc(it[2]), { it: 1, s: 3.2, c: K.ink, a: "start", op: 0.72 });
    });
    s += divider(w / 2, 197, 14, K.ant);
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };

  // 6. RSVP
  P.rsvp = function () {
    var w = 127, h = 89, cx = w / 2, rb = RB, s = paper(rr(0, 0, w, h, 2), K.ivo, "linen");
    s += deboss(rr(5, 5, w - 10, h - 10, 1), 0.45);
    s += tx(cx, 22, "Kindly reply", { f: "s", s: 10, c: K.mah });
    s += tx(cx, 30, "by " + rb.long, { it: 1, s: 3.6, c: K.ink, op: 0.8 });
    s += tx(16, 45, "Name", { it: 1, s: 3.8, c: K.mah, a: "start" }) + line("M30 45.5H111", K.ant, 0.22);
    s += '<circle cx="18" cy="56.4" r="1.6" fill="none" stroke="' + K.mah + '" stroke-width=".28"/>' + tx(22, 57.6, "Joyfully accepts", { s: 4.2, c: K.ink, a: "start" });
    s += '<circle cx="66" cy="56.4" r="1.6" fill="none" stroke="' + K.mah + '" stroke-width=".28"/>' + tx(70, 57.6, "Regretfully declines", { s: 4.2, c: K.ink, a: "start" });
    s += tx(16, 70, "Number of guests", { it: 1, s: 3.8, c: K.mah, a: "start" }) + line("M44 70.5H62", K.ant, 0.22);
    s += sprig(110, 82, 0.34, -28, { head: "hW", c: K.mah, bud: false });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 2) };
  };

  // 7. Venue & directions: burgundy, fine-line map, QR
  P.venue = function () {
    var w = 105, h = 148, cx = w / 2, L = "#EADFC9", s = paper(rr(0, 0, w, h, 2), K.bur);
    s += line(rr(5, 5, w - 10, h - 10, 1), K.ant, 0.25);
    s += tx(cx, 23, "Finding us", { f: "s", s: 11, c: K.ivo });
    s += tx(cx, 31, esc(cf.venue), { it: 1, s: 3.6, c: K.ivo, op: 0.85 });
    // map
    s += '<path d="' + rr(10, 37, 85, 64, 1) + '" fill="#66332F" stroke="' + K.ant + '" stroke-width=".2"/>';
    s += '<g fill="none" stroke="' + L + '" stroke-linecap="round">';
    s += '<path d="M10 55C30 54 60 57 95 53M10 61C30 60 60 63 95 59" stroke-width=".35"/>';
    s += '<path d="M60.5 59.8V96M64.5 59.4V96" stroke-width=".3"/>';
    s += '<path d="M10 82C25 80 40 84 58 82M24 37C26 46 25 50 24 55M84 37C82 44 83 49 84 53M68 78C76 77 86 80 95 78" stroke-width=".18" opacity=".55"/>';
    s += '<path d="' + rr(68, 64, 14, 8, 0.4) + '" stroke-width=".22" stroke-dasharray=".8 .5"/>';
    s += '<path d="M89 41V47M87.6 43L89 41L90.4 43" stroke-width=".25"/></g>';
    s += tx(89, 50.5, "N", { s: 2.8, c: L });
    // street labels from texts.venueMap, slots in order: main road, its km, the lane, a landmark
    var ml = cf.venueMap;
    if (ml[0]) s += tx(30, 59.4, esc(ml[0]), { it: 1, s: 3, c: L });
    if (ml[1]) s += tx(16, 66, esc(ml[1]), { it: 1, s: 2.6, c: L, a: "start", op: 0.8 });
    if (ml[3]) s += tx(75, 76.5, esc(ml[3]), { it: 1, s: 2.6, c: L });
    if (ml[2]) s += tx(58.5, 80, esc(ml[2]), { it: 1, s: 2.8, c: L, a: "end" });
    s += '<circle cx="62.5" cy="92" r="3.4" fill="#66332F"/>' + use("hWs", 62.5, 92, 9);
    s += tx(67.5, 93, "We are here", { it: 1, s: 3, c: K.ivo, a: "start" });
    // QR
    s += '<path d="' + rr(10, 108, 28, 28, 1.5) + '" fill="' + K.ivo + '"/>';
    s += '<rect x="12.5" y="110.5" width="23" height="23" fill="none" stroke="#CDBFA6" stroke-width=".2" stroke-dasharray="1 .8"/>';
    if (cf.qr) s += '<image href="' + esc(cf.qr) + '" x="12" y="110" width="24" height="24" preserveAspectRatio="xMidYMid meet"/>';
    else s += tx(24, 123.4, "QR", { s: 4, c: "#B8A383", ls: 0.4 }); // no QR photo yet: the dashed box stays, labelled
    s += tx(44, 115, "Scan for directions", { it: 1, s: 3.8, c: K.ivo, a: "start" });
    var addr = String(cf.address).split(", ");
    addr.slice(0, 3).forEach(function (l, i) {
      s += tx(44, 122 + i * 5, esc(l), { s: 3.3, c: K.ivo, a: "start", op: 0.85 });
    });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 2) };
  };

  // 8 / 9. Vows booklets: folded 95 x 135, cover shown
  P.hisVows = function () {
    var w = 95, h = 135, cx = w / 2 + 1.5, d = DT, s = paper(rr(0, 0, w, h, 1.5), K.mah);
    s += '<rect x="0" y="0" width="3" height="' + h + '" fill="url(#fold)"/>';
    s += foilLine(rr(7, 6, w - 12, h - 12, 0.8), 0.45) + foilLine(rr(9, 8, w - 16, h - 16, 0.5), 0.15);
    s += '<g color="' + K.lg + '">' + use("lMfs", cx - 11, 41, 19, { rot: 200 }) + use("lMfs", cx + 11, 40, 18, { rot: -20 }) + use("hMfs", cx, 31, 24) + "</g>";
    s += tx(cx, 75, "His vows", { f: "s", s: 15, c: "url(#foil)" });
    s += tx(cx, 86, cf.groom + ", to " + cf.bride, { it: 1, s: 4, c: K.ivo, op: 0.9 });
    s += divider(cx, 108, 16, K.ant, "hMfs");
    s += tx(cx, 118, d.short, { s: 3.6, c: K.ivo, op: 0.85 });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };
  P.herVows = function () {
    var w = 95, h = 135, cx = w / 2 + 1.5, d = DT, s = paper(rr(0, 0, w, h, 1.5), K.ivo);
    s += '<rect x="0" y="0" width="3" height="' + h + '" fill="url(#fold)" opacity=".5"/>';
    s += line(rr(7, 6, w - 12, h - 12, 0.8), K.ant, 0.25);
    s += sprig(78, 128, 0.62, -14, { head: "hW", c: K.mah });
    s += sprig(16, 126, 0.36, 18, { head: "hW", c: K.mah, bud: false });
    s += tx(cx, 40, "Her vows", { f: "s", s: 15, c: K.mah });
    s += tx(cx, 51, cf.bride + ", to " + cf.groom, { it: 1, s: 4, c: K.ink, op: 0.85 });
    s += tx(cx, 60, d.short, { s: 3.6, c: K.ink, op: 0.7 });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };
  P.vowsOutside = function (cover, darkCard) {
    var w = 190, h = 135, bg = darkCard ? K.mah : K.ivo, d = DT, s = paper(rr(0, 0, w, h, 1.5), bg);
    s += '<g transform="translate(95 0)">' + cover.svg + "</g>";
    s += darkCard ? '<g color="' + K.lg + '">' + use("hMfs", 47.5, 62, 9) + "</g>" : use("hWs", 47.5, 62, 9);
    s += tx(47.5, 74, d.dots, { s: 3.2, c: darkCard ? K.ivo : K.ink, op: 0.7, ls: 0.3 });
    s += line("M95 -4V-1M95 " + (h + 1) + "V" + (h + 4), "#9A8F84", 0.15);
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };
  P.vowsInside = function (who, to) {
    var w = 190, h = 135, s = paper(rr(0, 0, w, h, 1.5), K.ivo);
    s += '<rect x="' + (w / 2 - 6) + '" y="0" width="6" height="' + h + '" fill="url(#fold)" opacity=".25" transform="scale(-1 1) translate(' + -w + ' 0)"/>';
    s += '<rect x="' + w / 2 + '" y="0" width="5" height="' + h + '" fill="url(#fold)" opacity=".3"/>';
    s += tx(14, 24, "My promises to you,", { f: "s", s: 8, c: K.mah, a: "start" });
    s += tx(14, 31, who + ", for " + to, { it: 1, s: 3.4, c: K.ink, op: 0.7, a: "start" });
    for (var y = 42; y <= 122; y += 8) {
      s += line("M14 " + y + "H82", K.ant, 0.18);
      s += line("M108 " + (y - 16) + "H176", K.ant, 0.18);
    }
    s += tx(176, 124, "always", { f: "s", s: 6, c: K.mah, a: "end" });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };

  // 10. A letter to my love: laid paper, deckled edge
  P.letter = function () {
    var w = 148, h = 105, die = deckle(w, h, 41), s = paper(die, "#F8F3E8", "laid");
    s += tx(12, 15, "A letter to my love", { it: 1, s: 3.4, c: K.mah, a: "start" });
    s += tx(12, 28, "My dearest,", { f: "s", s: 9, c: K.mah, a: "start" });
    for (var y = 39; y <= 88; y += 7) s += line("M12 " + y + "H132", K.ant, 0.18);
    s += tx(132, 98, "Forever yours", { f: "s", s: 6.5, c: K.mah, a: "end" });
    s += sprig(132, 24, 0.3, 32, { head: "hW", c: K.mah, bud: false });
    return { w: w, h: h, svg: s, die: die };
  };

  // 11. Our promise: tall mahogany list
  P.promise = function () {
    var w = 99, h = 210, cx = w / 2, d = DT, s = paper(rr(0, 0, w, h, 2), K.mah);
    s += foilLine(rr(5, 5, w - 10, h - 10, 1), 0.35);
    s += tx(cx, 31, "Our promise", { f: "s", s: 13, c: "url(#foil)" });
    s += tx(cx, 41, cf.bride + " &amp; " + cf.groom + ", to each other", { it: 1, s: 3.8, c: K.ivo, op: 0.85 });
    var y = 60;
    cf.promises.slice(0, 6).forEach(function (p, i) {
      if (i) s += use("hMfs", cx, y - 9.5, 4);
      s += tx(cx, y, esc(p[0]), { s: 4.3, c: K.ivo, w: 500 });
      s += tx(cx, y + 5.6, esc(p[1]), { it: 1, s: 4.1, c: K.ivo, op: 0.88 });
      y += 22;
    });
    s += tx(cx, 196, d.dots, { s: 3.4, c: K.ivo, op: 0.75, ls: 0.4 });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 2) };
  };

  // 12. Thank you: square, foil wreath
  P.thanks = function () {
    var w = 105, h = 105, cx = w / 2, s = paper(rr(0, 0, w, h, 3), K.mah);
    s += '<g color="' + K.lg + '">' + wreath(cx, 44, 33, "lMfs", null, 140, 400, 24) + "</g>";
    s += use("hWf", cx - 14, 74, 12) + use("hWf", cx + 14, 74, 12) + use("hWf", cx, 78, 15);
    s += tx(cx, 48, "Thank you", { f: "s", s: 12, c: "url(#foil)" });
    s += tx(cx, 92, "for being part of our day, and of our story", { it: 1, s: 3.8, c: K.ivo, op: 0.9 });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 3) };
  };

  // 13. Couple monogram: round cotton coaster
  P.monogram = function () {
    var w = 80, h = 80, c = 40, d = DT, die = ellipseP(c, c, 40, 40), s = paper(die, K.ivo);
    s += deboss(ellipseP(c, c, 35.5, 35.5), 0.45);
    s += '<g color="' + K.mah + '">' + wreath(c, c, 29.5, "lIs", null, 25, 155, 13) + "</g>";
    s += use("hWs", c, c + 30, 9) + use("hWs", c - 11, c + 27.4, 6) + use("hWs", c + 11, c + 27.4, 6);
    s += monoPY(c, c - 1, 34, "url(#foil)", "#8F6E3E", INI);
    s += tx(c, 13.5, d.dots, { s: 3, c: K.ink, op: 0.7, ls: 0.3 });
    return { w: w, h: h, svg: s, die: die };
  };

  // 14 / 15. Name cards: vintage label shape
  P.nameCard = function (who, role, darkCard) {
    var w = 90, h = 50, bg = darkCard ? K.mah : K.ivo, fg = darkCard ? K.ivo : K.mah, die = label(0, 0, w, h, 7), s = paper(die, bg);
    s += darkCard ? foilLine(label(3, 3, w - 6, h - 6, 5.2), 0.3) : line(label(3, 3, w - 6, h - 6, 5.2), K.ant, 0.28);
    s += darkCard ? '<g color="' + K.lg + '">' + use("hMf", 18, 25, 15) + "</g>" : use("hW", 18, 25, 15);
    s += tx(54, 28, who, { f: "s", s: 15, c: darkCard ? "url(#foil)" : fg });
    s += tx(54, 38, role, { it: 1, s: 4, c: fg, op: 0.85 });
    return { w: w, h: h, svg: s, die: die };
  };

  // 16. Photo frames
  P.polaroid = function () {
    var w = 88, h = 107, s = paper(rr(0, 0, w, h, 0.8), "#F8F4EB");
    s += photo(5, 5, 78, 78, 0);
    s += '<path d="' + rr(5, 5, 78, 78, 0) + '" fill="none" stroke="#000" stroke-opacity=".08" stroke-width=".3"/>';
    s += tx(w / 2, 97, cf.bride + " &amp; " + cf.groom, { f: "s", s: 8, c: K.mah });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 0.8) };
  };
  P.archFrame = function () {
    var w = 90, h = 120, d = DT, win = arch(13, 12, 64, 84, 0.5), s = paper(rr(0, 0, w, h, 1.5), K.mah);
    s += photo(13, 12, 64, 84, 1, win);
    s += foilLine(arch(10.5, 9.5, 69, 89, 1), 0.35);
    s += '<g color="' + K.lg + '">' + use("hMfs", w / 2, 106, 7) + "</g>";
    s += tx(w / 2, 114.5, d.short, { it: 1, s: 3.4, c: K.ivo, op: 0.85 });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };
  P.cameo = function () {
    var w = 80, h = 100, d = DT, die = wavyOval(40, 50, 37.5, 47.5, 34, 0.03), s = paper(die, K.ivo);
    s += photo(13, 13, 54, 66, 2, ellipseP(40, 46, 27, 33));
    s += line(ellipseP(40, 46, 29, 35), K.ant, 0.3);
    var lv = "";
    for (var i = 0; i < 18; i++) {
      var a = (i / 18) * Math.PI * 2;
      if (Math.sin(a) > 0.86) continue;
      lv += use("lIs", 40 + 32 * Math.cos(a), 46 + 38.5 * Math.sin(a), 6.5, { rot: r((a * 180) / Math.PI + 90 + (i % 2 ? 30 : -30)), c: K.mah });
    }
    s += lv + use("hWs", 40, 84.5, 7);
    s += tx(40, 93, d.short, { it: 1, s: 3, c: K.mah });
    return { w: w, h: h, svg: s, die: die };
  };

  // 17. Quote: die-cut sunflower
  P.quote = function () {
    var w = 100, h = 100, c = 50, die = petalDie(c, c, 50, 40, 22), s = paper(die, K.ivo);
    for (var i = 0; i < 22; i++) {
      var a = (i / 22) * Math.PI * 2;
      s += line("M" + r(c + 37 * Math.cos(a)) + " " + r(c + 37 * Math.sin(a)) + "L" + r(c + 46 * Math.cos(a)) + " " + r(c + 46 * Math.sin(a)), K.mus, 0.2, null, 0.8);
    }
    s += line(ellipseP(c, c, 35, 35), K.ant, 0.25);
    s += line(ellipseP(c, c, 33.6, 33.6), K.ant, 0.12);
    cf.quote.forEach(function (l, i) {
      s += tx(c, 37 + i * 6.4, esc(l), { it: 1, s: 4.4, c: K.ink });
    });
    s += tx(c, 70, cf.bride + " &amp; " + cf.groom, { f: "s", s: 6.5, c: K.mah });
    s += use("hWs", c, 24, 6);
    return { w: w, h: h, svg: s, die: die };
  };

  // 18. Menu: vine borders
  P.menu = function () {
    var w = 99, h = 210, cx = w / 2, d = DT, s = paper(rr(0, 0, w, h, 1.5), K.ivo);
    s += vine(10, 16, 194, K.ant) + vine(89, 16, 194, K.ant);
    s += tx(cx, 36, "Menu", { f: "s", s: 15, c: K.mah });
    s += tx(cx, 45, "Resepsi, " + d.short, { it: 1, s: 3.6, c: K.ink, op: 0.8 });
    var list = cf.menu.slice(0, 5), step = Math.min(32, 130 / Math.max(1, list.length));
    list.forEach(function (m, i) {
      var y = 66 + i * step;
      if (i) s += use("hWs", cx, y - 10, 4);
      s += tx(cx, y, esc(m[0]), { it: 1, s: 3.8, c: K.mah });
      String(m[1])
        .split(", ")
        .forEach(function (l, j) {
          s += tx(cx, y + 7.5 + j * 6, esc(l), { s: 4.6, c: K.ink, w: 500 });
        });
    });
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };

  // 19. Favor tag
  P.favorTag = function () {
    var w = 50, h = 90, d = DT, die = tagShape(w, h, 9), s = paper(die, K.mah);
    s += foilLine("M12 5H38L44 11V83A2 2 0 0 1 42 85H8A2 2 0 0 1 6 83V11Z", 0.25);
    s += '<circle cx="25" cy="12" r="3.6" fill="url(#foil)"/><circle cx="25" cy="12" r="2.3" fill="#EFE7DA" stroke="#7E5A2E" stroke-width=".2"/>';
    s += monoPY(25, 41, 22, "url(#foil)", null, INI);
    s += tx(25, 62, "with love,", { it: 1, s: 3.8, c: K.ivo, op: 0.9 });
    s += tx(25, 69, d.dots, { s: 3.6, c: K.ivo, ls: 0.3 });
    s += '<g color="' + K.lg + '">' + use("hMfs", 25, 78, 6) + "</g>";
    return { w: w, h: h, svg: s, die: die, hole: [25, 12] };
  };

  // 20. Bookmark
  P.bookmark = function () {
    var w = 50, h = 180, d = DT, die = bookmarkShape(w, h, 9), s = paper(die, K.ivo);
    s += line("M4.5 7V" + (h - 7) + "L25 " + (h - 14) + "L45.5 " + (h - 7) + "V7", K.ant, 0.2);
    s += '<circle cx="25" cy="8" r="1.8" fill="#EFE7DA" stroke="' + K.ant + '" stroke-width=".25"/>';
    s += '<g color="' + K.mah + '">';
    s += '<path d="M25 138C21 118 29 96 24 72C22 62 25 54 25 48" fill="none" stroke="' + K.stem + '" stroke-width=".55"/>';
    s += '<path d="M26 138C22 118 30 96 25 72C23 62 26 54 26 48" fill="none" stroke="' + K.stem + '" stroke-width=".3"/>';
    s += use("lI", 15, 120, 22, { rot: 205 }) + use("lI", 35, 100, 20, { rot: -25 }) + use("lI", 15, 80, 18, { rot: 200 });
    s += '<path d="M24.5 90Q32 86 35 76" fill="none" stroke="' + K.stem + '" stroke-width=".4"/>' + use("bW", 35.5, 72, 10, { rot: 20 });
    s += use("hW", 25, 36, 36) + "</g>";
    s += tx(25, 151, INI[0] + " &amp; " + INI[1], { f: "s", s: 9, c: K.mah });
    s += tx(25, 158.5, d.dots, { s: 3, c: K.ink, op: 0.75, ls: 0.3 });
    return { w: w, h: h, svg: s, die: die, hole: [25, 8] };
  };


  const c = {
    invitation: P.invitation(),
    saveDate: P.saveDate(),
    loveStory: P.loveStory(),
    details: P.details(),
    order: P.order(),
    rsvp: P.rsvp(),
    venue: P.venue(),
    hisVows: P.hisVows(),
    herVows: P.herVows(),
    hisInside: P.vowsInside(cf.groom, cf.bride),
    herInside: P.vowsInside(cf.bride, cf.groom),
    letter: P.letter(),
    promise: P.promise(),
    thanks: P.thanks(),
    monogram: P.monogram(),
    bride: P.nameCard(cf.bride, "The bride", false),
    groom: P.nameCard(cf.groom, "The groom", true),
    polaroid: P.polaroid(),
    archFrame: P.archFrame(),
    cameo: P.cameo(),
    quote: P.quote(),
    menu: P.menu(),
    favorTag: P.favorTag(),
    bookmark: P.bookmark(),
  };
  c.hisOut = P.vowsOutside(c.hisVows, true);
  c.herOut = P.vowsOutside(c.herVows, false);
  c.sticker = { w: 32, h: 32, svg: "", die: ellipseP(16, 16, 15.8, 15.8), seal: true };
  return c;
}

/* ---------- drawing a sheet ---------- */
function pieceSvg(card, svgBody, p, ox, oy, cut) {
  const x = r(ox + p.x);
  const y = r(oy + p.y);
  const t = p.rot ? "translate(" + r(x + p.w) + " " + y + ") rotate(90)" : "translate(" + x + " " + y + ")";
  const cutLine = cut && card.die ? '<path d="' + card.die + '" fill="none" stroke="#9A8F84" stroke-width=".15"/>' : "";
  return '<g transform="' + t + '">' + svgBody + cutLine + "</g>";
}
function sheetSvg(PW, PH, defs, inner) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + PW + " " + PH + '" width="' + PW + 'mm" height="' + PH + 'mm">' + defs + inner + "</svg>";
}
function listNames(names) {
  return Object.keys(names)
    .map((k) => {
      const n = names[k];
      const lb = LABEL[k] || k;
      if (k === "liner") return lb;
      return n > 1 ? n + " " + lb.charAt(0).toLowerCase() + lb.slice(1) + (/s$/.test(lb) ? "" : "s") : lb;
    })
    .join(", ");
}

function render(ctx) {
  const opt = optionsWithDefaults(ctx.options);
  const cf = details(ctx);
  const CARDS = cardsFor(cf);
  const defs = buildDefs();
  const warnings = [];
  if (!cf.date) warnings.push("No event date yet: the cards print without a date");
  if (!cf.rsvpBy) warnings.push("No reply-by date yet: the details card and RSVP print without one");
  // the theme's wording is a sample (Putri & Yoga's day): say so when a printed piece still uses it
  const sample = (key) => JSON.stringify((ctx.texts || {})[key]) === JSON.stringify(SAMPLES.en[key]);
  const SAMPLE_NOTES = [
    ["order", "schedule", "Order of the day still shows the sample schedule"],
    ["menu", "menu", "Menu still shows the sample menu"],
    ["loveStory", "loveStory", "Our love story still shows the sample story"],
  ];

  const PW = ctx.paper.w;
  const PH = ctx.paper.h;
  const m = opt.margin ? 5 : 0;
  const W = PW - 2 * m;
  const H = PH - 2 * m;
  const gap = opt.gap;
  const qty = opt.counts;
  for (const [piece, key, note] of SAMPLE_NOTES) if (qty[piece] > 0 && sample(key)) warnings.push(note);
  const page = (svg, caption, extra) => ({ w: PW, h: PH, svg: sheetSvg(PW, PH, defs, svg), label: caption, ...extra });

  const flat = [];
  let stickerN = 0;
  for (const it of ITEMS) {
    if (it.kind) continue;
    for (let i = 0; i < qty[it.key]; i++) {
      if (it.key === "sticker") flat.push({ key: it.key, w: 32, h: 32, n: stickerN++ });
      else if (CARDS[it.key]) flat.push({ key: it.key, w: CARDS[it.key].w, h: CARDS[it.key].h });
    }
  }
  const pages = [];
  for (const pg of pack(flat, W, H, gap, opt.rotate)) {
    const names = {};
    const body = pg.items
      .map((p) => {
        const c = CARDS[p.it.key];
        names[p.it.key] = (names[p.it.key] || 0) + 1;
        return pieceSvg(c, c.seal ? seal(16, 16, 30, 3 + p.it.n * 5, cf.initials) : c.svg, p, m + pg.dx, m + pg.dy, opt.cut);
      })
      .join("");
    pages.push(page(body, listNames(names)));
  }

  // vow booklets: outside on one sheet, inside on the back of it (flip on the long edge)
  const spreads = [];
  for (let i = 0; i < qty.hisBook; i++) spreads.push({ key: "his", w: 190, h: 135 });
  for (let j = 0; j < qty.herBook; j++) spreads.push({ key: "her", w: 190, h: 135 });
  for (const pg of pack(spreads, W, H - 8, gap + 4, false)) { // room for the fold marks above and below
    let front = "";
    let back = "";
    for (const p of pg.items) {
      const out = CARDS[p.it.key + "Out"];
      const ins = CARDS[p.it.key + "Inside"];
      front += pieceSvg(out, out.svg, { x: p.x, y: p.y, w: p.w, h: p.h, rot: false }, m + pg.dx, m + 4, opt.cut);
      // mirror across the long edge so the inside lands behind its cover
      back += pieceSvg(ins, ins.svg, { x: W - p.x - p.w, y: p.y, w: p.w, h: p.h, rot: false }, m - pg.dx, m + 4, opt.cut);
    }
    pages.push(page(front, "vow booklet covers", { duplex: "front" }));
    pages.push(page(back, "vow booklet insides", { duplex: "back" }));
  }

  for (let l = 0; l < qty.liner; l++) pages.push(page('<rect width="' + PW + '" height="' + PH + '" fill="url(#liner)"/>', "Envelope liner paper"));
  return { pages, warnings };
}

export default {
  id: "keepsake-set",
  name: "Keepsake set",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["en"] },
  papers: PAPERS,
  bleed: false,
  stocks: ["ivory", "mahogany"],
  options: OPTIONS,
  textKeys: ["schedule", "menu", "promises", "quote", "loveStory", "venueMap"],
  render,
};
