// Pure ES module: usable from Node and the browser.
// The Sunflower keepsake set: 24 printable pieces packed several to a sheet, the vow booklets
// printed both sides, and a sheet of envelope liner paper, drawn in the style of the invitation
// (invitation-v1.html). cardsFor() is copied as it is into collection/keepsake-print.html and
// keepsake-collection.html, so keep it free of anything they do not have (only art.js, D and cf).
import { dateWords } from "../../../engine/dates.js";
import { firstDate } from "../../../engine/events.js";
import { pack } from "../../../engine/pack.js";
import SAMPLES from "../texts.js";
import {
  K, r, esc, tx, txFit, bigName, couple, coupleLines, rr, arch, bookmarkShape, bookmarkInset, tagShape, ellipseP, paper, line, frame, frameLines,
  buildDefs, use, bouquet, bouquets, bfly, star, heart, orn, underline, monogram, ring, icon, pin, seal, photo as photoArt,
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
function D(iso, lang) {
  const w = dateWords(iso, lang === "id" ? "id" : "en");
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

// The printed labels: theme texts "keepsake.<name>", so a couple can reword them in their own texts.
function labels(texts, lang) {
  const out = {};
  for (const src of [SAMPLES.en, SAMPLES[lang] || {}, texts])
    for (const k of Object.keys(src)) if (k.startsWith("keepsake.")) out[k.slice(9)] = src[k];
  return out;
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
    lang: ctx.lang === "id" ? "id" : "en",
    t: labels(texts, ctx.lang),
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
  var uid = 0; // photo clip ids, counted per render
  var photo = function (x, y, w, h, idx, shapeD) {
    return photoArt(x, y, w, h, cf.photos[idx], "ph" + ++uid, shapeD);
  };
  // the labels, in the project's language; escaped here, once, so a reworded label prints as text
  var T = {};
  Object.keys(cf.t).forEach(function (k) {
    var v = cf.t[k];
    T[k] = Array.isArray(v) ? v.map(esc) : esc(v);
  });
  var fillT = function (str, v) {
    return str.replace(/\{(\w+)\}/g, function (m, k) {
      return k in v ? v[k] : m;
    });
  };
  var DT = D(cf.date, cf.lang);
  var RB = D(cf.rsvpBy, cf.lang);
  var INI = cf.initials;
  var DOTS = DT.dots ? DT.dots.split(".").join(" · ") : "";
  var NAMES = cf.bride + " &amp; " + cf.groom;
  var P = {};
  // the invitation's type
  var LABEL = function (s, c, ls) {
    return { f: "u", up: 1, s: s, c: c || K.olive, ls: ls == null ? r(s * 0.2) : ls };
  };

  // 1. Main invitation: the front of the invitation, on a card
  P.invitation = function () {
    var w = 127, h = 178, cx = w / 2, d = DT, die = rr(0, 0, w, h, 2),
      s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tl", 40], ["tr", 28], ["bl", 28], ["br", 34]]);
    s += bfly(105, 58, 8, 14) + bfly(20, 122, 7, -14, K.sage) + star(18, 100, 3) + star(110, 104, 2.6) + heart(109, 124, 3.2);
    s += tx(cx, 49, T.weddingOf, LABEL(3.6));
    s += bigName(cx, 63, cf.bride, 86, { f: "d", up: 1, s: 15, c: K.brown });
    s += tx(cx, 82, "&amp;", { f: "s", s: 10, c: K.honey });
    s += bigName(cx, 94, cf.groom, 86, { f: "d", up: 1, s: 15, c: K.brown });
    s += tx(cx, 111, T.invite, { it: 1, w: 600, s: 4.2, c: K.olive });
    s += txFit(cx, 120, d.dayWords, 92, { f: "d", w: 700, s: 4.6, c: K.brown });
    s += tx(cx, 126.5, d.yearWords, { it: 1, w: 600, s: 4.2, c: K.brown });
    s += underline(cx, 129, 22);
    var when = cf.akad ? fillT(T.whenBoth, { akad: esc(cf.akad), resepsi: esc(cf.resepsi) }) : fillT(T.whenOne, { resepsi: esc(cf.resepsi) });
    s += txFit(cx, 137.5, when, 84, { w: 600, s: 4, c: K.ink });
    s += txFit(cx, 143, esc(cf.venue), 62, { it: 1, s: 3.8, c: K.ink, down: 1 });
    return { w: w, h: h, svg: s, die: die };
  };

  // 2. Save the date: calendar page
  P.saveDate = function () {
    var w = 105, h = 148, cx = w / 2, d = DT, die = rr(0, 0, w, h, 2),
      s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tl", 30], ["br", 30]]);
    s += bfly(88, 24, 7, 16) + star(15, 120, 2.6) + heart(87, 36, 2.6);
    s += tx(cx + 4, 25, T.saveDate, LABEL(3.4));
    s += tx(cx, 36, d.month, { f: "d", it: 1, s: 6.4, c: K.brown });
    var gx = 15, cw = (w - 30) / 7, letters = T.weekdays;
    letters.forEach(function (l, i) {
      s += tx(gx + cw * (i + 0.5), 46, l, { f: "u", s: 3.2, c: K.olive });
    });
    s += line("M" + gx + " 48.6H" + (w - gx), K.sage, 0.3);
    for (var n = 1; n <= d.dim; n++) {
      var k = d.first + n - 1, col = k % 7, row = Math.floor(k / 7), x = gx + cw * (col + 0.5), y = 56 + row * 8.2;
      if (n === d.d) {
        s += '<circle cx="' + r(x) + '" cy="' + r(y - 1.4) + '" r="3.7" fill="' + K.peach + '"/>';
        s += use("sf", x + 3.4, y - 4.9, 4.2);
        s += tx(x, y, n, { f: "d", w: 700, s: 4.2, c: K.brown });
      } else s += tx(x, y, n, { w: 600, s: 4.2, c: K.ink });
    }
    var nm = { f: "d", up: 1, s: 5.4, c: K.brown }, more = (coupleLines(cf.bride, cf.groom, 60, nm).lines.length - 1) * 5.6;
    s += orn(cx, 106 - more / 2, 22);
    s += couple(cx - 6, 117 - more / 2, cf.bride, cf.groom, 60, nm, 5.6);
    s += tx(cx - 6, 124 + more / 2, T.formalFollows, { it: 1, w: 600, s: 3.8, c: K.olive });
    return { w: w, h: h, svg: s, die: die };
  };

  // 3. Our love story: photo and timeline
  P.loveStory = function () {
    var w = 148, h = 105, d = DT, die = rr(0, 0, w, h, 2), s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tr", 24], ["bl", 22]]);
    s += '<g transform="rotate(-3 38 44)">';
    s += '<path d="' + rr(14, 12, 48, 63, 0.5) + '" fill="#FFFFFF" stroke="' + K.sage + '" stroke-width=".3"/>';
    s += photo(17, 15, 42, 46, 0);
    s += tx(38, 70.5, T.storyPhoto, { f: "s", s: 5, c: K.honey });
    s += "</g>";
    s += '<rect x="30" y="8.5" width="16" height="5" fill="' + K.peach + '" opacity=".75" transform="rotate(-6 38 11)"/>';
    s += bfly(66, 84, 7, -12) + heart(64, 16, 2.8);
    s += tx(103, 22, T.storyTitle, LABEL(3.4));
    s += tx(103, 30, T.storyIntro[0], { it: 1, w: 600, s: 3.6, c: K.ink });
    s += tx(103, 35, T.storyIntro[1], { it: 1, w: 600, s: 3.6, c: K.ink });
    s += line("M80 45V91", K.sage, 0.3, "1 1");
    // the timeline lines come from texts.loveStory; the last one carries the wedding date
    var story = cf.loveStory.slice(0, 4), last = story.length - 1;
    var items = story.map(function (t, i) {
      return i === last ? [esc(t), d.short] : [esc(t)];
    });
    items.forEach(function (it, i) {
      var y = 48 + i * 13.5;
      s += '<circle cx="80" cy="' + (y - 1.3) + '" r="2.6" fill="' + K.paper + '"/>' + (i === last ? use("sf", 80, y - 1.3, 5.6) : heart(80, y - 1.3, 3.4));
      s += tx(86, y, it[0], { w: 700, s: 4.2, c: K.brown, a: "start" });
      if (it[1]) s += tx(86, y + 5.4, it[1], { f: "d", it: 1, s: 3.4, c: K.olive, a: "start" });
      else s += tx(86, y + 5.4, T.byHand, { f: "h", w: 500, s: 3.8, c: K.honey, a: "start" }) + line("M113 " + (y + 5.8) + "H130", K.sage, 0.25);
    });
    return { w: w, h: h, svg: s, die: die };
  };

  // 4. Wedding details
  P.details = function () {
    var w = 127, h = 178, cx = w / 2, d = DT, rb = RB, die = rr(0, 0, w, h, 2),
      s = paper(die) + frame(w, h);
    // long names take more lines at the bottom: everything under the title moves up by half of that
    var nm = { f: "d", up: 1, s: 4.4, c: K.brown }, more = (coupleLines(cf.bride, cf.groom, 60, nm).lines.length - 1) * 4.8, u = more / 2;
    s += bouquets(w, h, [["tl", 32], ["tr", 22], ["bl", 22], ["br", 32]]);
    s += star(18, 76, 2.8) + bfly(108, 90, 7, 12) + heart(19, 128, 3);
    s += tx(cx, 42, T.details, { f: "s", s: 10, c: K.olive });
    s += tx(cx, 55 - u, T.when, LABEL(3.2));
    s += txFit(cx, 63 - u, d.long, 90, { f: "d", w: 700, s: 4.8, c: K.brown });
    s += underline(cx, 65.6 - u, 24);
    if (cf.akad) {
      s += tx(cx - 22, 77 - u, T.akad, LABEL(3.2)) + tx(cx - 22, 86 - u, esc(cf.akad), { w: 700, s: 6.4, c: K.brown });
      s += tx(cx + 22, 77 - u, T.resepsi, LABEL(3.2)) + tx(cx + 22, 86 - u, esc(cf.resepsi), { w: 700, s: 6.4, c: K.brown });
      s += line("M" + cx + " " + (73 - u) + "V" + (89 - u), K.sage, 0.3);
    } else {
      // resepsi only: one centred column where the two used to sit
      s += tx(cx, 77 - u, T.resepsi, LABEL(3.2)) + tx(cx, 86 - u, esc(cf.resepsi), { w: 700, s: 6.4, c: K.brown });
    }
    var addr = String(cf.address), cut = addr.indexOf(", ", Math.min(18, addr.length - 1));
    s += tx(cx, 101 - u, T.where, LABEL(3.2));
    s += txFit(cx, 108.5 - u, esc(cf.venue), 88, { f: "d", s: 4.4, c: K.brown });
    s += txFit(cx, 115 - u, esc(cut > 0 ? addr.slice(0, cut) : addr), 84, { it: 1, w: 600, s: 4, c: K.ink });
    if (cut > 0) s += txFit(cx, 120.5 - u, esc(addr.slice(cut + 2)), 84, { it: 1, w: 600, s: 4, c: K.ink });
    s += tx(cx, 133 - u, T.replyBy, LABEL(3.2));
    s += tx(cx, 140.5 - u, rb.long, { w: 700, s: 4.6, c: K.brown });
    s += orn(cx, 148 - u, 16);
    s += couple(cx, 157 - u, cf.bride, cf.groom, 60, nm, 4.8);
    return { w: w, h: h, svg: s, die: die };
  };

  // 5. Order of the day: tall card with icon timeline
  P.order = function () {
    var w = 99, h = 210, d = DT, die = rr(0, 0, w, h, 2), s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tl", 30], ["tr", 30], ["bl", 24], ["br", 24]]);
    s += bfly(84, 44, 6, 14) + star(14, 52, 2.6);
    s += tx(w / 2, 41, T.orderTitle, { f: "s", s: 9, c: K.olive });
    s += txFit(w / 2, 49, d.long, 70, LABEL(3.2, K.olive, 0.4));
    var list = cf.schedule.slice(0, 6), step = Math.min(26, 116 / Math.max(1, list.length)), y0 = 64;
    s += line("M33 " + (y0 - 6) + "V" + r(y0 + step * (list.length - 1) + 6), K.sage, 0.3);
    list.forEach(function (it, i) {
      var y = y0 + i * step;
      s += '<circle cx="33" cy="' + y + '" r="4.6" fill="' + K.paper + '" stroke="' + K.sage + '" stroke-width=".35"/>';
      s += icon(i % 5, 33, y, K.olive);
      s += tx(26, y + 1.4, esc(it[0]), { f: "d", w: 700, s: 3.8, c: K.brown, a: "end" });
      s += tx(41, y + 0.6, esc(it[1]), { w: 700, s: 4.6, c: K.brown, a: "start" });
      if (it[2]) s += tx(41, y + 5.6, esc(it[2]), { it: 1, w: 600, s: 3.4, c: K.ink, a: "start" });
    });
    s += orn(w / 2, 186, 12, { mid: "heart" });
    return { w: w, h: h, svg: s, die: die };
  };

  // 6. RSVP
  P.rsvp = function () {
    var w = 127, h = 89, cx = w / 2, rb = RB, die = rr(0, 0, w, h, 2), s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tl", 24], ["br", 24]]);
    s += star(106, 16, 2.6) + heart(20, 72, 2.8);
    s += tx(cx, 22, T.rsvpTitle, { f: "s", s: 8.5, c: K.olive });
    s += tx(cx, 30, fillT(T.rsvpBy, { date: rb.long }), { it: 1, w: 600, s: 3.8, c: K.ink });
    s += tx(16, 45, T.rsvpName, { f: "u", up: 1, s: 3, c: K.olive, ls: 0.5, a: "start" }) + line("M31 45.5H111", K.sage, 0.3);
    s += '<circle cx="18" cy="56.4" r="1.7" fill="none" stroke="' + K.olive + '" stroke-width=".3"/>' + tx(22, 57.7, T.accepts, { w: 600, s: 4.2, c: K.brown, a: "start" });
    s += '<circle cx="64" cy="56.4" r="1.7" fill="none" stroke="' + K.olive + '" stroke-width=".3"/>' + tx(68, 57.7, T.declines, { w: 600, s: 4.2, c: K.brown, a: "start" });
    s += tx(30, 70, T.guests, { f: "u", up: 1, s: 3, c: K.olive, ls: 0.5, a: "start" }) + line("M69 70.5H88", K.sage, 0.3);
    return { w: w, h: h, svg: s, die: die };
  };

  // 7. Venue and directions: the invitation's airmail location card
  P.venue = function () {
    var w = 105, h = 148, cx = w / 2, die = rr(0, 0, w, h, 2), s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tl", 24], ["tr", 24], ["br", 22]]);
    s += pin(cx - 17.5, 23.2, 4.2) + tx(cx + 2, 22, T.finding, LABEL(3.4));
    s += txFit(cx, 31, esc(cf.venue), 76, { f: "d", s: 4.2, c: K.brown });
    // map, inside an airmail border
    s += '<path d="' + rr(11, 36, 83, 66, 1) + '" fill="url(#airmail)"/>';
    s += '<path d="' + rr(13.5, 38.5, 78, 61, 0.5) + '" fill="#FBF7EC"/>';
    var M = "#E8E0CB", O = "#D6CBB0";
    s += '<g fill="none" stroke-linecap="round">';
    s += '<path d="M13.5 57C33 56 60 59 91.5 55" stroke="' + O + '" stroke-width="5"/><path d="M62.5 58V99.5" stroke="' + O + '" stroke-width="4.4"/>';
    s += '<path d="M13.5 57C33 56 60 59 91.5 55" stroke="' + M + '" stroke-width="4.2"/><path d="M62.5 58V99.5" stroke="' + M + '" stroke-width="3.6"/>';
    s += '<path d="M13.5 83C26 81 40 85 59 83M26 38.5C28 46 27 50 26 55M84 38.5C82 44 83 49 84 54M66 79C75 78 84 81 91.5 79" stroke="' + M + '" stroke-width="1.8"/>';
    s += '<path d="M20 57.4H62.5V91" stroke="' + K.olive + '" stroke-width=".7"/>';
    s += '<path d="' + rr(70, 64, 14, 8, 0.6) + '" stroke="' + K.sage + '" stroke-width=".3" stroke-dasharray=".8 .6"/>';
    s += '<path d="M87 41V47M85.6 43L87 41L88.4 43" stroke="' + K.olive + '" stroke-width=".3"/></g>';
    s += tx(87, 50.5, T.north, { f: "u", s: 2.8, c: K.olive });
    // street labels from texts.venueMap, slots in order: main road, its km, the lane, a landmark
    var ml = cf.venueMap, L = { f: "u", w: 500, s: 3, c: "#7A6A55" };
    var at = function (o) {
      var p = {};
      for (var k in L) p[k] = L[k];
      for (var k2 in o) p[k2] = o[k2];
      return p;
    };
    if (ml[0]) s += tx(34, 53, esc(ml[0]), at({}));
    if (ml[1]) s += tx(17, 64, esc(ml[1]), at({ a: "start", s: 2.8 }));
    if (ml[3]) s += tx(77, 76.5, esc(ml[3]), at({ s: 2.8 }));
    if (ml[2]) s += tx(60, 76, esc(ml[2]), at({ a: "end" }));
    s += pin(62.5, 92.4, 5.4) + tx(66.5, 92, T.here, { f: "u", s: 3, c: K.olive, a: "start" });
    // QR
    s += '<path d="' + rr(12, 108, 27, 27, 1.5) + '" fill="#FFFFFF" stroke="' + K.sage + '" stroke-width=".3"/>';
    s += '<rect x="14" y="110" width="23" height="23" fill="none" stroke="' + K.honey + '" stroke-width=".25" stroke-dasharray=".9 .7"/>';
    if (cf.qr) s += '<image href="' + esc(cf.qr) + '" x="13.5" y="109.5" width="24" height="24" preserveAspectRatio="xMidYMid meet"/>';
    else s += tx(25.5, 123.4, "QR", { f: "u", s: 4, c: K.sage, ls: 0.4 }); // no QR photo yet: the dashed box stays, labelled
    s += tx(44, 113.5, T.scan, { it: 1, w: 600, s: 3.8, c: K.olive, a: "start" });
    var addr = String(cf.address).split(", ");
    addr.slice(0, 3).forEach(function (l, i) {
      s += txFit(44, 120 + i * 5, esc(l), 36, { s: 3.6, c: K.ink, a: "start" });
    });
    return { w: w, h: h, svg: s, die: die };
  };

  // 8 / 9. Vows booklets: folded 95 x 135, cover shown. His on mahogany, hers on white.
  var vowCover = function (title, from, to, dark) {
    var w = 95, h = 135, cx = w / 2 + 1.5, die = rr(0, 0, w, h, 1.5),
      fg = dark ? K.cream : K.brown, s = paper(die, dark ? K.mah : K.paper) + frame(w, h, dark);
    s += bouquets(w, h, dark ? [["tr", 30], ["bl", 30]] : [["tl", 30], ["br", 30]]);
    s += dark ? star(20, 42, 2.6) + star(76, 96, 2.2) + heart(74, 104, 2.6) : bfly(76, 44, 7, 14) + star(20, 96, 2.6);
    s += tx(cx, 60, title, { f: "s", s: 14, c: K.honey });
    s += bigName(cx, 74, from, 64, { f: "d", up: 1, s: 6.4, c: fg });
    s += tx(cx, 84.5, T.to, { f: "s", w: 600, s: 5, c: K.honey });
    s += bigName(cx, 92, to, 64, { f: "d", up: 1, s: 6.4, c: fg });
    s += tx(cx, 106, DOTS, LABEL(3.2, dark ? K.honey : K.olive, 0.8));
    return { w: w, h: h, svg: s, die: die };
  };
  P.hisVows = function () {
    return vowCover(T.hisVows, cf.groom, cf.bride, true);
  };
  P.herVows = function () {
    return vowCover(T.herVows, cf.bride, cf.groom, false);
  };
  P.vowsOutside = function (cover, darkCard) {
    var w = 190, h = 135, bg = darkCard ? K.mah : K.paper, s = paper(rr(0, 0, w, h, 1.5), bg);
    s += frame(95, h, darkCard);
    s += ring(47.5, 64, 17, { dark: darkCard, bg: bg, flower: 8 });
    s += monogram(47.5, 63, 9, INI, darkCard ? { c: K.cream } : {});
    s += tx(47.5, 92, DOTS, LABEL(3.2, darkCard ? K.honey : K.olive, 0.8));
    s += '<g transform="translate(95 0)">' + cover.svg + "</g>";
    s += line("M95 -4V-1M95 " + (h + 1) + "V" + (h + 4), K.cut, 0.15);
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };
  P.vowsInside = function (who, to) {
    var w = 190, h = 135, s = paper(rr(0, 0, w, h, 1.5));
    s += frame(95, h) + '<g transform="translate(95 0)">' + frame(95, h) + "</g>";
    s += bouquets(95, h, [["bl", 22]]) + '<g transform="translate(95 0)">' + bouquets(95, h, [["br", 22]]) + "</g>";
    s += tx(15, 27, T.promisesTo, { f: "s", s: 7.5, c: K.olive, a: "start" });
    s += tx(15, 34, fillT(T.vowsFor, { who: who, to: to }), { it: 1, w: 600, s: 3.8, c: K.ink, a: "start" });
    for (var y = 44; y <= 108; y += 8) s += line("M15 " + y + "H80", K.sage, 0.25);
    for (var y2 = 26; y2 <= 98; y2 += 8) s += line("M110 " + y2 + "H175", K.sage, 0.25);
    s += tx(172, 111, T.always, { f: "s", s: 7, c: K.honey, a: "end" });
    s += heart(62, 120, 3) + star(128, 112, 2.6);
    return { w: w, h: h, svg: s, die: rr(0, 0, w, h, 1.5) };
  };

  // 10. A letter to my love
  P.letter = function () {
    var w = 148, h = 105, die = rr(0, 0, w, h, 2), s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tr", 26], ["bl", 24]]);
    s += bfly(110, 15, 6, 12);
    s += tx(15, 19, T.letterTitle, { f: "u", up: 1, s: 3.2, c: K.olive, ls: 0.6, a: "start" });
    s += tx(15, 31, T.dearest, { f: "s", s: 8, c: K.olive, a: "start" });
    for (var y = 40; y <= 75; y += 7) s += line("M15 " + y + "H133", K.sage, 0.25);
    s += tx(133, 87, T.yours, { f: "s", s: 6.5, c: K.honey, a: "end" });
    s += line("M100 95H133", K.sage, 0.25) + heart(94, 94.5, 2.6);
    return { w: w, h: h, svg: s, die: die };
  };

  // 11. Our promise: tall mahogany list
  P.promise = function () {
    var w = 99, h = 210, cx = w / 2, die = rr(0, 0, w, h, 2), s = paper(die, K.mah) + frame(w, h, true);
    s += bouquets(w, h, [["tl", 30], ["tr", 30], ["bl", 24], ["br", 24]]);
    s += tx(cx, 43, T.promiseTitle, { f: "s", s: 11, c: K.honey });
    // wrapped, the line under the title goes down from its place (the title's "J" hangs over it)
    s += txFit(cx, 51, fillT(T.promiseSub, { names: NAMES }), 72, { it: 1, w: 600, s: 3.8, c: K.cream, down: 1 });
    var y = 64;
    cf.promises.slice(0, 6).forEach(function (p, i) {
      if (i) s += i % 2 ? star(cx, y - 8.6, 2.4) : heart(cx, y - 8.6, 2.6);
      s += txFit(cx, y, esc(p[0]), 76, { w: 700, s: 4.4, c: K.cream });
      s += txFit(cx, y + 5.4, esc(p[1]), 76, { it: 1, w: 600, s: 4, c: K.cream, op: 0.88 });
      y += 19.5;
    });
    s += tx(cx, 186, DOTS, LABEL(3.2, K.honey, 0.8));
    return { w: w, h: h, svg: s, die: die };
  };

  // 12. Thank you: square, mahogany
  P.thanks = function () {
    var w = 105, h = 105, cx = w / 2, die = rr(0, 0, w, h, 3), s = paper(die, K.mah) + frame(w, h, true);
    s += bouquets(w, h, [["tl", 32], ["tr", 18], ["bl", 18], ["br", 32]]);
    s += star(84, 30, 2.6) + star(20, 76, 2.2) + bfly(80, 42, 6, 14);
    var nm = { f: "d", up: 1, s: 4.2, c: K.cream, ls: 0.3 }, more = (coupleLines(cf.bride, cf.groom, 54, nm).lines.length - 1) * 4.6;
    s += tx(cx, 53 - more / 2, T.thanksTitle, { f: "s", s: 14, c: K.honey });
    s += txFit(cx, 63 - more / 2, T.thanksSub, 70, { it: 1, w: 600, s: 3.8, c: K.cream });
    s += orn(cx, 69.5 - more / 2, 14, { mid: "heart", c: K.honey });
    s += couple(cx, 78 - more / 2, cf.bride, cf.groom, 54, nm, 4.6);
    return { w: w, h: h, svg: s, die: die };
  };

  // 13. Couple monogram: round coaster, the invitation's back cover seal
  P.monogram = function () {
    var w = 80, h = 80, c = 40, die = ellipseP(c, c, 40, 40), s = paper(die);
    s += ring(c, c + 2, 32, { flower: 10 });
    s += monogram(c, c - 1, 13, INI);
    s += tx(c, c + 14, DOTS, LABEL(3, K.olive, 0.7));
    s += heart(c, c + 22, 2.6);
    return { w: w, h: h, svg: s, die: die };
  };

  // 14 / 15. Name cards
  P.nameCard = function (who, role) {
    var w = 90, h = 50, die = rr(0, 0, w, h, 2.5), s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tl", 20], ["br", 20]]);
    s += star(76, 12, 2.2) + heart(13, 38, 2.4);
    s += tx(45, 17, role, LABEL(3));
    s += bigName(45, 28.5, who, 50, { f: "d", up: 1, s: 9, c: K.brown });
    return { w: w, h: h, svg: s, die: die };
  };

  // 16. Photo frames
  P.polaroid = function () {
    var w = 88, h = 107, die = rr(0, 0, w, h, 1), s = paper(die, "#FFFFFF");
    s += photo(6, 6, 76, 76, 0);
    s += frameLines(rr(6, 6, 76, 76, 0), rr(4.4, 4.4, 79.2, 79.2, 0.6));
    s += bouquet(84, 86, 22, "br");
    // wrapped script names 6.8 apart: closer, a descender ("gg") runs into the capital under it.
    // Three lines at most (a fourth would reach up over the photo's frame); small names come closer
    var nm = { f: "s", s: 7, c: K.olive, maxLines: 3 }, cl = coupleLines(cf.bride, cf.groom, 58, nm),
      nl = cl.lines.length, lh = Math.min(6.8, r(cl.s * 1.3));
    s += couple(w / 2 - 6, nl > 1 ? 95 - ((nl - 1) * lh) / 2 : 95, cf.bride, cf.groom, 58, nm, lh);
    s += heart(15, 93, 2.6);
    return { w: w, h: h, svg: s, die: die };
  };
  P.archFrame = function () {
    var w = 90, h = 120, die = rr(0, 0, w, h, 2), win = arch(15, 14, 60, 80, 0.5), s = paper(die) + frame(w, h);
    s += photo(15, 14, 60, 80, 1, win);
    s += frameLines(arch(12.6, 11.6, 64.8, 84.8, 1), arch(13.8, 12.8, 62.4, 82.4, 0.8));
    s += bouquets(w, h, [["bl", 22], ["br", 22]]);
    s += bfly(13, 20, 6, -14) + star(78, 22, 2.4);
    s += tx(w / 2, 104, DOTS, LABEL(3, K.olive, 0.5));
    s += use("sf", w / 2, 111, 4.6);
    return { w: w, h: h, svg: s, die: die };
  };
  P.cameo = function () {
    var w = 80, h = 100, die = rr(0, 0, w, h, 2), s = paper(die) + frame(w, h);
    s += photo(13, 13, 54, 66, 2, ellipseP(40, 46, 26, 32));
    s += frameLines(ellipseP(40, 46, 28.4, 34.4), ellipseP(40, 46, 27.2, 33.2));
    s += bouquets(w, h, [["tl", 22], ["tr", 22]]);
    s += tx(40, 89, DOTS, LABEL(3, K.olive, 0.5));
    s += heart(13, 88, 2.4) + star(67, 88, 2.2);
    return { w: w, h: h, svg: s, die: die };
  };

  // 17. Quote
  P.quote = function () {
    var w = 100, h = 100, c = 50, die = rr(0, 0, w, h, 2.5), s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tl", 26], ["br", 26]]);
    s += bfly(80, 20, 6, 14) + star(20, 80, 2.4);
    // wrapped script names 6.6 apart (see the polaroid)
    var nm = { f: "s", s: 6.5, c: K.honey }, more = (coupleLines(cf.bride, cf.groom, 52, nm).lines.length - 1) * 6.6;
    s += orn(c, 28 - more / 2, 12, { mid: "heart" });
    cf.quote.forEach(function (l, i) {
      s += txFit(c, 39 - more / 2 + i * 6.2, esc(l), 64, { it: 1, w: 600, s: 4.4, c: K.ink });
    });
    s += couple(c, 70 - more / 2, cf.bride, cf.groom, 52, nm, 6.6);
    return { w: w, h: h, svg: s, die: die };
  };

  // 18. Menu
  P.menu = function () {
    var w = 99, h = 210, cx = w / 2, d = DT, die = rr(0, 0, w, h, 2), s = paper(die) + frame(w, h);
    s += bouquets(w, h, [["tl", 30], ["tr", 30], ["bl", 24], ["br", 24]]);
    s += bfly(16, 176, 6, -12) + star(83, 172, 2.4);
    s += tx(cx, 44, T.menuTitle, { f: "s", s: 15, c: K.olive });
    s += txFit(cx, 52, fillT(T.menuSub, { date: d.short }), 70, LABEL(3.2, K.olive, 0.4));
    var list = cf.menu.slice(0, 5), step = Math.min(30, 118 / Math.max(1, list.length));
    list.forEach(function (m, i) {
      var y = 70 + i * step;
      if (i) s += orn(cx, y - 9.5, 9, { mid: "sf", ms: 4 });
      s += txFit(cx, y, esc(m[0]), 70, LABEL(3.2, K.olive, 0.5));
      String(m[1])
        .split(", ")
        .forEach(function (l, j) {
          s += txFit(cx, y + 7 + j * 5.8, esc(l), 74, { w: 600, s: 4.6, c: K.brown });
        });
    });
    return { w: w, h: h, svg: s, die: die };
  };

  // 19. Favor tag (mahogany)
  P.favorTag = function () {
    var w = 50, h = 90, c = 9, die = tagShape(w, h, c), s = paper(die, K.mah);
    var tagIn = function (i) {
      var e = r(c + i * 0.414);
      return "M" + e + " " + i + "H" + r(w - e) + "L" + r(w - i) + " " + e + "V" + r(h - i - 1.5) + "A1.5 1.5 0 0 1 " + r(w - i - 1.5) + " " + r(h - i) + "H" + r(i + 1.5) + "A1.5 1.5 0 0 1 " + i + " " + r(h - i - 1.5) + "V" + e + "Z";
    };
    s += frameLines(tagIn(3.4), tagIn(4.6), true);
    s += '<circle cx="25" cy="12" r="3.6" fill="' + K.honey + '"/><circle cx="25" cy="12" r="2.3" fill="#EFE7DA"/>';
    s += bouquets(w, h, [["bl", 19], ["br", 19]], 2);
    s += monogram(25, 33, 9, INI, { c: K.cream });
    s += tx(25, 48, T.withLove, { f: "s", s: 5.2, c: K.honey });
    s += tx(25, 56, DOTS, LABEL(3, K.cream, 0.3));
    return { w: w, h: h, svg: s, die: die, hole: [25, 12] };
  };

  // 20. Bookmark
  P.bookmark = function () {
    var w = 50, h = 180, v = 9, die = bookmarkShape(w, h, v), s = paper(die);
    s += frameLines(bookmarkInset(w, h, v, 3.4), bookmarkInset(w, h, v, 4.6));
    s += '<circle cx="25" cy="10" r="1.9" fill="#FFFFFF" stroke="' + K.sage + '" stroke-width=".3"/>';
    s += bouquets(w, h, [["tl", 20], ["tr", 20]], 2);
    s += bouquet(2, 166, 22, "bl") + bouquet(48, 166, 22, "br");
    s += ring(25, 62, 17, { flower: 8 });
    s += monogram(25, 60, 8, INI);
    s += tx(25, 71, DOTS, LABEL(3, K.olive, 0.25));
    s += bfly(36, 92, 6, 14) + star(14, 98, 2.4);
    s += tx(25, 110, T.bookmark[0], { it: 1, w: 600, s: 4, c: K.ink });
    s += tx(25, 116, T.bookmark[1], { it: 1, w: 600, s: 4, c: K.ink });
    s += tx(25, 122, T.bookmark[2], { it: 1, w: 600, s: 4, c: K.ink });
    s += heart(25, 131, 2.8);
    return { w: w, h: h, svg: s, die: die, hole: [25, 10] };
  };

  var c = {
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
    bride: P.nameCard(cf.bride, T.bride),
    groom: P.nameCard(cf.groom, T.groom),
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
  const sampleLang = SAMPLES[cf.lang] || SAMPLES.en;
  const sample = (key) => JSON.stringify((ctx.texts || {})[key]) === JSON.stringify(sampleLang[key]);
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
  kind: "extra",
  name: "Keepsake set",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: PAPERS,
  bleed: false,
  stocks: ["ivory", "mahogany"],
  options: OPTIONS,
  textKeys: ["schedule", "menu", "promises", "quote", "loveStory", "venueMap"],
  render,
};
