// Sample project data for tests and previews: the Putri & Yoga couple as aa-undangan-bigger.html has them.
import { defaultProject } from "./project.js";

const VENUE = "Kediaman Keluarga Mempelai Wanita";
const ADDRESS = "Jl. A. Yani KM.14.400, Gang 99 (Samping DHL Express)";
const FAMILIES = [
  "Bapak Syahran dan Ibu Fatimah",
  "Bapak H. Juni Mada (Alm) dan Hj. Juminah (Alm)",
  "Bapak Arsyad dan Ibu Noor Halidah",
  "Bapak Samsudin dan Istri",
];

const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function merge(base, over) {
  if (!isPlain(base) || !isPlain(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = merge(base[k], v);
  return out;
}

// map and qr are photo file names on the resepsi event; project is a deep override (arrays replace).
export function sampleProject({ lang = "id", nickname = "", islamic = false, bismillah = false, map = "", qr = "", resepsiOnly = false, longNames = false, project } = {}) {
  const p = defaultProject({ themeId: "sunflower", lang, bride: "Putri", groom: "Yoga" });
  p.couple.bride = {
    ...p.couple.bride, full: "Putri Nabella", title: "S.Kom", father: "Samsi (Anci Bengkel)", mother: "Rusinah",
    relation: "Putri Sulung", nickname, nicknamePrefix: nickname ? "biasa disapa" : "",
  };
  p.couple.groom = {
    ...p.couple.groom, full: "Muhammad Yoga Adha Pratama", title: "S.Kom",
    father: longNames ? "Priyo Gunawan Sasmita Wijaya" : "Priyo Gunawan", mother: "Nani Elliawati", relation: "Putra Bungsu",
  };
  const at = { date: "2027-01-17", venue: VENUE, address: ADDRESS };
  const [akad, resepsi] = p.events;
  p.events = [
    { ...akad, ...at, start: "07.00" },
    { ...resepsi, ...at, start: "08.00", map, qr },
  ];
  if (resepsiOnly) p.events = p.events.slice(1);
  p.families = [...FAMILIES];
  p.religious = { bismillah, islamic };
  return project ? merge(p, project) : p;
}

// The long-name fixture: the full names used as the names on the card, a long venue and the
// religious wording on. longer: the bride's name longer still ("Putri Nabella Ramadhani
// Kusumawardhani"), for the stacks where long names squeeze the date and the title.
export const LONG_GROOM = "Muhammad Yoga Adha Pratama Wicaksono";
export const LONG_VENUE = "Gedung Serbaguna Masjid Agung Al-Ikhlas Kecamatan Sukmajaya";
export const LONG_BRIDE = "Putri Nabella Ramadhani";
export const LONGER_BRIDE = "Putri Nabella Ramadhani Kusumawardhani";
export function longProject({ lang = "id", longer = false, ...rest } = {}) {
  const p = sampleProject({ lang, longNames: true, islamic: true, bismillah: true, ...rest });
  p.couple.groom.full = LONG_GROOM;
  p.couple.groom.short = LONG_GROOM;
  p.couple.bride.short = longer ? LONGER_BRIDE : LONG_BRIDE;
  p.events = p.events.map((e) => ({ ...e, venue: LONG_VENUE }));
  return p;
}
