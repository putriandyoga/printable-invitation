// Pure ES module: usable from Node and the browser.
// The core pieces' default wording (core.*), in Indonesian and English, and the helpers that turn a
// couple's details into printed lines. A theme may override any key in its own texts; a couple's
// own changes live in project.texts. Religious lines print only when the couple turns them on:
// bismillah only with religious.bismillah; every Islamic line (key without "Plain") only with
// religious.islamic, else its "...Plain" twin.
import { fill } from "../text.js";
import { dateWords } from "../dates.js";

const ID = {
  "core.weddingOf": "Undangan Pernikahan",
  "core.amp": "&",
  "core.and": "dengan",
  "core.bismillah": "Bismillahirrahmanirrahim",
  "core.opening": "Assalamu'alaikum Warahmatullahi Wabarakatuh",
  "core.openingPlain": "Dengan penuh sukacita,",
  "core.message": "Dengan memohon rahmat dan ridho Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami:",
  "core.messagePlain": "Tanpa mengurangi rasa hormat, kami bermaksud mengundang Bapak/Ibu/Saudara/i pada acara pernikahan putra-putri kami:",
  // the relation line, the father, the mother, the word joining them
  "core.parents": ["{relation} dari", "Bapak {name}", "Ibu {name}", "&"],
  // the relation printed when the couple has none: bride, groom
  "core.relation": ["Putri", "Putra"],
  "core.when": "yang InsyaAllah akan diselenggarakan pada:",
  "core.whenPlain": "yang akan diselenggarakan pada:",
  "core.akad": "Akad Nikah",
  "core.resepsi": "Resepsi",
  // an earlier event's time, the last event's time, an event with an end time
  "core.time": "Pukul {start}",
  "core.timeOpen": "Pukul {start} - Selesai",
  "core.timeRange": "Pukul {start} - {end}",
  "core.venue": "Bertempat di",
  "core.closing": "Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir untuk memberikan doa restu kepada kedua mempelai.",
  "core.closingPlain": "Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan restu kepada kedua mempelai.",
  "core.wassalam": "Wassalamu'alaikum Warahmatullahi Wabarakatuh",
  "core.families": "Turut Mengundang",
  "core.guestTo": "Kepada Yth.",
  "core.guest": "Bapak/Ibu/Saudara/i",
  "core.saveTheDate": "Save the Date",
  "core.stdMessage": "Atas izin Allah SWT, kami akan melangsungkan pernikahan. Mohon luangkan waktu untuk berbahagia bersama kami.",
  "core.stdMessagePlain": "Kami akan melangsungkan pernikahan. Mohon luangkan waktu untuk berbahagia bersama kami.",
  "core.formalFollows": "Undangan resmi akan menyusul",
  "core.weekdays": ["M", "S", "S", "R", "K", "J", "S"],
  "core.thanks": "Terima Kasih",
  "core.thanksMessage": "Terima kasih telah menjadi bagian dari hari bahagia kami. Kehadiran, doa, dan restu Bapak/Ibu/Saudara/i sungguh berarti bagi kami.",
  "core.blessing": "Semoga Allah SWT membalas segala kebaikan Bapak/Ibu/Saudara/i.",
  "core.blessingPlain": "Semoga kebahagiaan senantiasa menyertai Bapak/Ibu/Saudara/i.",
  "core.withLove": "Dengan penuh cinta,",
  "core.table": "Meja",
  "core.menuTitle": "Menu",
  "core.menuSub": "Hidangan resepsi · {date}",
  // [course, dishes separated by ", "]
  "core.menu": [
    ["Pembuka", "Sup asparagus kepiting"],
    ["Hidangan utama", "Nasi kuning, ayam bakar madu, sayur urap"],
    ["Pencuci mulut", "Puding lapis, buah segar"],
    ["Minuman", "Es teh manis, es jeruk"],
  ],
  "core.favorTitle": "Terima Kasih",
  "core.favorSub": "Jazakumullahu khairan",
  "core.favorSubPlain": "atas doa & kehadirannya",
};

const EN = {
  "core.weddingOf": "The wedding of",
  "core.amp": "&",
  "core.and": "and",
  "core.bismillah": "Bismillahirrahmanirrahim",
  "core.opening": "Assalamu'alaikum Warahmatullahi Wabarakatuh",
  "core.openingPlain": "With joyful hearts,",
  "core.message": "By the grace and blessing of Allah SWT, we request the honour of your presence at the wedding of",
  "core.messagePlain": "Together with our families, we request the honour of your presence at the wedding of",
  "core.parents": ["{relation} of", "Mr. {name}", "Mrs. {name}", "&"],
  "core.relation": ["Daughter", "Son"],
  "core.when": "which, InsyaAllah, will take place on",
  "core.whenPlain": "which will take place on",
  "core.akad": "Wedding vows",
  "core.resepsi": "Reception",
  "core.time": "{start}",
  "core.timeOpen": "From {start}",
  "core.timeRange": "{start} to {end}",
  "core.venue": "At",
  "core.closing": "It would be an honour and a joy for us if you could join us and offer your prayers and blessings to the bride and groom.",
  "core.closingPlain": "It would be an honour and a joy for us to share this day with you and to have your blessing.",
  "core.wassalam": "Wassalamu'alaikum Warahmatullahi Wabarakatuh",
  "core.families": "Together with our families",
  "core.guestTo": "Kindly addressed to",
  "core.guest": "Mr / Mrs / Ms",
  "core.saveTheDate": "Save the Date",
  "core.stdMessage": "By the will of Allah, we are getting married. Please keep the day free to celebrate with us.",
  "core.stdMessagePlain": "We are getting married! Please keep the day free to celebrate with us.",
  "core.formalFollows": "Formal invitation to follow",
  "core.weekdays": ["S", "M", "T", "W", "T", "F", "S"],
  "core.thanks": "Thank you",
  "core.thanksMessage": "Thank you for being part of our happiest day. Your presence, your kind wishes and your blessings mean the world to us.",
  "core.blessing": "May Allah reward your kindness many times over.",
  "core.blessingPlain": "With all our love and gratitude.",
  "core.withLove": "With love,",
  "core.table": "Table",
  "core.menuTitle": "Menu",
  "core.menuSub": "Wedding reception · {date}",
  "core.menu": [
    ["To begin", "Crab and asparagus soup"],
    ["Main course", "Yellow rice, honey grilled chicken, urap vegetables"],
    ["Something sweet", "Layered pudding, fresh fruit"],
    ["To drink", "Iced sweet tea, iced orange"],
  ],
  "core.favorTitle": "Thank you",
  "core.favorSub": "Jazakumullahu khairan",
  "core.favorSubPlain": "for celebrating with us",
};

export const coreTexts = { id: ID, en: EN };

// A theme's texts with the core defaults under them, so the Texts tab and resolveTexts see every
// core key. The theme's own wording wins.
export function withCoreTexts(themeTexts = {}) {
  const out = {};
  for (const lang of new Set(["en", "id", ...Object.keys(themeTexts)])) {
    out[lang] = { ...(coreTexts[lang] || coreTexts.en), ...(themeTexts[lang] || {}) };
  }
  return out;
}

const clean = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();

/**
 * Reads core texts for one render: t(key) a string, list(key) an array, rel(key) the Islamic line
 * or its Plain twin by the couple's switches. Everything is filled with vars and returned raw
 * (escape when inserting).
 */
export function textReader(ctx, vars) {
  const lang = ctx.lang === "id" ? "id" : "en";
  const texts = ctx.texts || {};
  const religious = (ctx.project && ctx.project.religious) || {};
  const raw = (key) => (key in texts ? texts[key] : key in coreTexts[lang] ? coreTexts[lang][key] : coreTexts.en[key]);
  const t = (key, more) => clean(fill(Array.isArray(raw(key)) ? raw(key).join(" ") : raw(key), { ...vars, ...more }));
  const list = (key, more) => {
    const v = raw(key);
    return (Array.isArray(v) ? v : v == null || v === "" ? [] : String(v).split("\n")).map((x) =>
      Array.isArray(x) ? x.map((y) => clean(fill(y, { ...vars, ...more }))) : clean(fill(x, { ...vars, ...more })));
  };
  const rel = (key, more) => (religious.islamic ? t(key, more) : t(key + "Plain", more));
  return { t, list, rel, raw, lang, islamic: !!religious.islamic, bismillah: !!religious.bismillah };
}

/* ---------- people ---------- */
const EN_WORDS = {
  putri: "daughter", putra: "son", anak: "child", sulung: "eldest", pertama: "first", kedua: "second", ketiga: "third",
  keempat: "fourth", kelima: "fifth", keenam: "sixth", ketujuh: "seventh", bungsu: "youngest", tunggal: "only", terakhir: "youngest",
};
const ORDER = ["eldest", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "youngest", "only"];
// "Putri Sulung" -> "Eldest daughter" for an English card; "" when a word isn't known (the card
// then prints the plain "Daughter of").
export function relationEn(relation) {
  const words = clean(relation).toLowerCase().replace(/\s+(dari|of)$/, "").split(" ").filter(Boolean);
  if (!words.length) return "";
  const out = words.map((w) => EN_WORDS[w] || (/^[a-z]+$/.test(w) && /^(daughter|son|child|eldest|first|second|third|fourth|fifth|youngest|only)$/.test(w) ? w : null));
  if (out.some((w) => !w)) return "";
  const who = out.filter((w) => !ORDER.includes(w));
  const rank = out.filter((w) => ORDER.includes(w));
  const s = [...rank, ...who].join(" ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// The name printed for a person: full name (else short) with the title after a comma.
export function fullName(p) {
  const name = clean(p && (p.full || p.short));
  const title = clean(p && p.title);
  return name && title ? `${name}, ${title}` : name;
}

/**
 * "Putri Sulung dari Bapak X & Ibu Y"; "" when neither parent is entered (no dangling "Putri dari").
 * which: 0 bride, 1 groom.
 */
export function parentsLine(p, which, R) {
  const father = clean(p && p.father);
  const mother = clean(p && p.mother);
  if (!father && !mother) return "";
  const [relT, fatherT, motherT, and] = R.list("core.parents");
  const given = clean(p && p.relation).replace(/\s+(dari|of)$/i, "");
  const fallback = (R.list("core.relation")[which] || "");
  const relation = R.lang === "en" ? relationEn(given) || fallback : given || fallback;
  const parts = [];
  if (relation && relT) parts.push(clean(fill(relT, { relation })));
  if (father) parts.push(clean(fill(fatherT || "{name}", { name: father })));
  if (mother) parts.push((father ? clean(and || "&") + " " : "") + clean(fill(motherT || "{name}", { name: mother })));
  return parts.join(" ");
}

/* ---------- events ---------- */
// "07.00" stays as typed in Indonesian; in English it becomes "7:00 AM".
export function clock(t, lang) {
  const s = clean(t);
  const m = /^(\d{1,2})[.:](\d{2})$/.exec(s);
  if (!m || lang !== "en") return s;
  const h = Number(m[1]);
  if (h > 23) return s;
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * The couple's akad and resepsi as printed rows: [{ type, label, date (long words), time, venue,
 * address }], in date order, without an akad the couple doesn't have. sameDate/sameVenue say
 * whether a card can print the date and the place once for all of them.
 */
export function eventRows(project, R) {
  const list = ((project && project.events) || []).filter((e) => e && (e.type === "akad" || e.type === "resepsi"));
  const rows = list.map((e, i) => {
    const start = clock(e.start, R.lang);
    const end = clock(e.end, R.lang);
    const key = end ? "core.timeRange" : i === list.length - 1 ? "core.timeOpen" : "core.time";
    const dw = dateWords(e.date, R.lang);
    return {
      type: e.type,
      label: R.t(e.type === "akad" ? "core.akad" : "core.resepsi"),
      iso: clean(e.date),
      date: dw ? dw.long : "",
      time: start ? R.t(key, { start, end }) : "",
      venue: clean(e.venue),
      address: clean(e.address),
    };
  });
  const dates = new Set(rows.map((r) => r.iso).filter(Boolean));
  const venues = new Set(rows.map((r) => r.venue).filter(Boolean));
  const place = rows.find((r) => r.type === "resepsi" && r.venue) || rows.find((r) => r.venue) || { venue: "", address: "" };
  return { rows, sameDate: dates.size <= 1, sameVenue: venues.size <= 1, venue: place.venue, address: place.address };
}

export const families = (list) => (Array.isArray(list) ? list.map(clean).filter(Boolean) : []);
