// Pure ES module: usable from Node and the browser.
export class ProjectError extends Error {
  constructor(message, code = "invalid") {
    super(message);
    this.name = "ProjectError";
    this.code = code; // "invalid" | "not_found" | "unreadable" | "too_large" | "conflict"
  }
}

const person = (short = "") => ({ short, full: "", title: "", father: "", mother: "", relation: "", nickname: "", nicknamePrefix: "", instagram: "" });
const event = (id, name, start) => ({ id, type: id, name, date: "", start, end: "", venue: "", address: "", mapUrl: "", qr: "", map: "" });

/** @param {{ themeId?: string, lang?: string, bride?: string, groom?: string }} [opts] */
export function defaultProject({ themeId, lang = "en", bride = "", groom = "" } = {}) {
  const now = new Date().toISOString();
  return {
    schema: 1,
    id: "",
    themeId,
    lang,
    createdAt: now,
    updatedAt: now,
    archived: false,
    couple: { bride: person(bride), groom: person(groom) },
    events: [event("akad", "Akad nikah", "07.00"), event("resepsi", "Resepsi", "08.00")],
    rsvpBy: "",
    families: [],
    religious: { bismillah: false, islamic: false },
    photos: [],
    texts: {},
    pieces: {},
  };
}

// Plan 1 kept one `parents` line: it becomes the father when there is no father or mother yet.
function normalizePerson(base, given) {
  const { parents, ...rest } = { ...base, ...given };
  if (!rest.father && !rest.mother && typeof parents === "string") rest.father = parents;
  return rest;
}

export function normalizeProject(raw) {
  if (!raw || !raw.themeId) throw new ProjectError("Project has no theme");
  const base = defaultProject({ themeId: raw.themeId, lang: raw.lang });
  const out = { ...base, ...raw };
  out.couple = {
    bride: normalizePerson(base.couple.bride, raw.couple && raw.couple.bride),
    groom: normalizePerson(base.couple.groom, raw.couple && raw.couple.groom),
  };
  out.religious = { ...base.religious, ...raw.religious };
  if (!Array.isArray(out.events)) out.events = base.events;
  out.events = out.events.map((e) => ({ map: "", ...e }));
  out.families = Array.isArray(raw.families) ? raw.families.filter((f) => typeof f === "string") : [];
  if (!Array.isArray(out.photos)) out.photos = [];
  if (!out.texts || typeof out.texts !== "object") out.texts = {};
  if (!out.pieces || typeof out.pieces !== "object") out.pieces = {};
  return out;
}

export function resolveTexts(themeTexts, lang, overrides) {
  const en = (themeTexts && themeTexts.en) || {};
  const own = (themeTexts && themeTexts[lang]) || {};
  return { ...en, ...own, ...(overrides || {}) };
}

// Windows device names that can't be file or folder names (any case, any extension).
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
export const isReservedName = (stem) => RESERVED.test(String(stem));

export function slugFor(bride, groom, taken) {
  const clean = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  let base = [clean(bride), clean(groom)].filter(Boolean).join("-").slice(0, 56).replace(/-+$/, "") || "project";
  if (isReservedName(base)) base = `${base}-couple`;
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}
