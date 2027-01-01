// The two couples every theme is checked with, and helpers to create them on a test-print server.
// Used by themes.test.js and scripts/theme-sheet.mjs.
import assert from "node:assert/strict";
import sharp from "sharp";
import { LONGER_BRIDE, longProject, sampleProject } from "../src/engine/fixtures.js";
import { J, baseOf } from "./helpers.js";

// Putri & Yoga as they are.
export const putriFixture = (lang = "id") => sampleProject({ lang });

// The long-name fixture (src/engine/fixtures.js longProject), with the religious wording on, and
// the same with a longer bride's name.
export const longFixture = (lang = "id") => longProject({ lang });
export const longerFixture = (lang = "id") => longProject({ lang, longer: true });

// A couple of the long fixture's wording with the names bride and groom (as on the card and in full).
export function namedFixture(bride, groom, lang = "id") {
  const p = longProject({ lang });
  p.couple.bride.short = p.couple.bride.full = bride;
  p.couple.groom.short = p.couple.groom.full = groom;
  return p;
}

// A mid-length couple of many short words: the shape that breaks onto three or four lines at a
// size the long fixtures never reach.
export const MANY_WORDS = ["Sri Ayu Dewi Lestari Putri", "Eko Budi Adi Nugroho Saputra"];

// Real Indonesian name parts, short to long, for randomCouples.
const PARTS = [
  "Sri", "Ayu", "Eko", "Adi", "Dwi", "Tri", "Nur", "Siti", "Dewi", "Budi", "Agus", "Rina", "Yoga", "Putri", "Wahyu", "Indah",
  "Fajar", "Rizky", "Bayu", "Lestari", "Pratama", "Saputra", "Anggraini", "Kurniawan", "Ramadhani", "Wicaksono", "Nugroho",
  "Kusumawardhani", "Setiawan", "Maharani", "Purnamasari", "Hidayatullah", "Fitriani", "Muhammad", "Anastasia", "Humaira",
  "Fauzan", "Raden", "Ajeng", "Larasati", "Prasetyo", "Novitasari",
];
// n couples [bride, groom] of 1 to 5 parts each, none longer than the longer fixture's bride (the
// longest name the pieces are made for), the same for the same seed (a small LCG).
export function randomCouples(n, seed = 9) {
  let x = seed >>> 0;
  const rnd = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const one = () => Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => PARTS[Math.floor(rnd() * PARTS.length)]).join(" ");
  const name = () => {
    for (;;) {
      const s = one();
      if (s.length <= LONGER_BRIDE.length) return s;
    }
  };
  return Array.from({ length: n }, () => [name(), name()]);
}

// A drawn stand-in for a pre-wedding photo (two soft figures against a warm sky).
export function samplePhoto() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="2000">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9d7c3"/><stop offset=".65" stop-color="#d8b79a"/><stop offset="1" stop-color="#8f8a6e"/></linearGradient></defs>
<rect width="1600" height="2000" fill="url(#s)"/>
<circle cx="640" cy="900" r="170" fill="#5d4a42"/><path d="M360 2000C360 1350 480 1100 660 1100S930 1350 930 2000Z" fill="#f3ece2"/>
<circle cx="960" cy="800" r="185" fill="#4a3b35"/><path d="M720 2000C740 1300 820 1010 990 1010S1300 1300 1320 2000Z" fill="#3f4a46"/></svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

// Creates a couple of themeId from a fixture. photo: upload the sample photo first.
// pieces: {[pieceId]: {inOrder, options}}. Returns the project id.
export async function createCouple(srv, themeId, fixture, { photo = false, pieces = {} } = {}) {
  const base = baseOf(srv);
  const json = async (r, what) => {
    const body = await r.json();
    assert.ok(r.ok, `${what} failed: ${body.error}`);
    return body;
  };
  const created = await json(await fetch(base + "/api/projects", {
    method: "POST", headers: J,
    body: JSON.stringify({ themeId, lang: fixture.lang, bride: fixture.couple.bride.short || "Putri", groom: fixture.couple.groom.short || "Yoga" }),
  }), "creating the couple");
  if (photo) {
    await json(await fetch(base + `/api/projects/${created.id}/photos?name=prewed.jpg`, {
      method: "POST", headers: { "Content-Type": "image/jpeg" }, body: await samplePhoto(),
    }), "uploading the photo");
  }
  const now = await json(await fetch(base + `/api/projects/${created.id}`), "reading the couple");
  const next = {
    ...now, lang: fixture.lang, couple: fixture.couple, events: fixture.events, families: fixture.families,
    religious: fixture.religious, rsvpBy: fixture.rsvpBy, pieces,
  };
  await json(await fetch(base + `/api/projects/${created.id}`, { method: "PUT", headers: J, body: JSON.stringify(next) }), "saving the couple");
  return created.id;
}
