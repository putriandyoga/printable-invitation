import fs from "node:fs/promises";
import path from "node:path";
import { ProjectError, defaultProject, normalizeProject, slugFor } from "../shared/project.js";
import { firstDate } from "../shared/events.js";
import { isSafeId, safeFileName, projectsDir, projectDir } from "./paths.js";

const MAX_PHOTO = 25 * 1024 * 1024;

// Returns "jpg" | "png" | "webp" from the file's own bytes, or null.
function sniffImage(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}
const EXT_KIND = { ".jpg": "jpg", ".jpeg": "jpg", ".png": "png", ".webp": "webp" };

// Windows briefly locks files that antivirus, indexing or backup tools are reading; a rename
// over such a file fails with one of these and works a moment later.
const BUSY = new Set(["EPERM", "EACCES", "EBUSY"]);
const RENAME_TRIES = 10;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let tmpCounter = 0;
// Write to a tmp file, flush it to disk, keep the previous version as .bak (best effort), then
// rename over the real file, retrying while Windows holds it (about 1 s in all). On failure the
// tmp file is removed and the old file is left as it was.
async function writeJsonAtomic(io, file, data) {
  const tmp = `${file}.${process.pid}.${++tmpCounter}.tmp`;
  let renamed = false;
  try {
    const fh = await io.open(tmp, "w");
    try {
      await fh.writeFile(JSON.stringify(data, null, 2));
      await fh.sync();
    } finally {
      await fh.close();
    }
    await io.copyFile(file, `${file}.bak`).catch(() => {});
    for (let i = 1; ; i++) {
      try {
        await io.rename(tmp, file);
        renamed = true;
        return;
      } catch (e) {
        if (!BUSY.has(e.code) || i >= RENAME_TRIES) throw e;
        await sleep(20 * i);
      }
    }
  } finally {
    if (!renamed) await io.rm(tmp, { force: true }).catch(() => {});
  }
}

const CONFLICT = "This couple was changed in another window. Reload to see the latest.";

// A stamp strictly later than the stored one, so two saves in the same millisecond still differ.
function nextStamp(prev) {
  const now = Date.now();
  const last = Date.parse(prev);
  return new Date(Number.isFinite(last) && last >= now ? last + 1 : now).toISOString();
}

// Stored photos first, then any new names; there is no delete-photo feature, so a save never drops one.
const unionPhotos = (stored, given) => [...stored, ...given.filter((f) => !stored.includes(f))];

// `options.fs` replaces node:fs/promises for project.json writes (tests use it to fake a locked file).
export function createStore(dataDir, { fs: io = fs } = {}) {
  const file = (id) => path.join(projectDir(dataDir, id), "project.json");

  async function ids() {
    try {
      return (await fs.readdir(projectsDir(dataDir), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
    } catch {
      return [];
    }
  }

  // An unreadable project carries a short `reason` for the couples list.
  const unreadable = (id, e, reason) => Object.assign(new ProjectError(`project.json for ${id} can't be read: ${e.message}`, "unreadable"), { reason });

  async function read(id) {
    if (!isSafeId(id)) throw new ProjectError("Unknown project", "not_found");
    let text;
    try {
      text = await fs.readFile(file(id), "utf8");
    } catch (e) {
      if (e.code === "ENOENT") throw new ProjectError("Unknown project", "not_found");
      throw unreadable(id, e, `project.json can't be read (${e.code || e.message})`);
    }
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (e) {
      throw unreadable(id, e, "project.json is damaged");
    }
    try {
      return { ...normalizeProject(raw), id };
    } catch (e) {
      throw unreadable(id, e, "project.json has no theme");
    }
  }

  // Writes to one project land in order, one at a time.
  const queues = new Map();
  function enqueue(id, run) {
    const prev = queues.get(id) || Promise.resolve();
    const next = prev.then(run, run);
    const tail = next.catch(() => {});
    queues.set(id, tail);
    tail.then(() => queues.get(id) === tail && queues.delete(id));
    return next;
  }
  async function writeNow(project) {
    await fs.mkdir(path.join(projectDir(dataDir, project.id), "photos"), { recursive: true });
    await writeJsonAtomic(io, file(project.id), project);
    return project;
  }
  const write = (project) => enqueue(project.id, () => writeNow(project));

  // Read the latest project and add a stored photo name, all inside the write queue.
  // updatedAt is left alone: it is the edit token an open project tab sends back with its next
  // save, and photos are merged on save anyway, so an upload must not turn that save into a conflict.
  function appendPhoto(id, name) {
    return enqueue(id, async () => {
      const p = await read(id);
      if (!p.photos.includes(name)) p.photos = [...p.photos, name];
      return writeNow(p);
    });
  }

  // `baseUpdatedAt` is the updatedAt the caller last saw. When given, the save is refused with
  // code "conflict" if the project changed since (another tab, an archive from the couples list).
  // It is compared inside the write queue, so two saves from the same base can't both land.
  async function save(project, { baseUpdatedAt } = {}) {
    if (!project || !isSafeId(project.id)) throw new ProjectError("Unknown project", "not_found");
    const p = normalizeProject(project);
    return enqueue(p.id, async () => {
      const stored = await read(p.id);
      if (baseUpdatedAt !== undefined && baseUpdatedAt !== stored.updatedAt) throw new ProjectError(CONFLICT, "conflict");
      p.photos = unionPhotos(stored.photos, p.photos);
      p.updatedAt = nextStamp(stored.updatedAt);
      return writeNow(p);
    });
  }

  // Claim a fresh project folder: mkdir without `recursive` fails with EEXIST if another
  // create got there first, and then the next slug is tried.
  async function claimId(bride, groom) {
    await fs.mkdir(projectsDir(dataDir), { recursive: true });
    const taken = new Set(await ids());
    for (;;) {
      const id = slugFor(bride, groom, taken);
      try {
        await fs.mkdir(projectDir(dataDir, id));
        return id;
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
        taken.add(id);
      }
    }
  }

  async function create({ themeId, lang, bride, groom } = {}) {
    if (!themeId) throw new ProjectError("Project has no theme");
    const p = defaultProject({ themeId, lang, bride, groom });
    p.id = await claimId(bride, groom);
    return write(p);
  }

  // Readable projects first, newest first; unreadable ones follow as { id, error }.
  async function list() {
    const out = [];
    const broken = [];
    for (const id of await ids()) {
      try {
        const p = await read(id);
        out.push({ id, bride: p.couple.bride.short, groom: p.couple.groom.short, themeId: p.themeId, firstDate: firstDate(p.events), archived: !!p.archived, updatedAt: p.updatedAt });
      } catch (e) {
        broken.push({ id, error: e.code === "not_found" ? "project.json is missing" : e.reason || "project.json can't be read" });
      }
    }
    out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    broken.sort((a, b) => (a.id < b.id ? -1 : 1));
    return [...out, ...broken];
  }

  // Only the order setup is copied: theme, language, pieces with their options and the generic
  // texts. Everything about the couple, their dates and places, and their photos starts blank.
  const PERSONAL_TEXTS = ["loveStory", "quote", "venueMap"];
  async function duplicate(id, { bride, groom } = {}) {
    const src = await read(id);
    const p = defaultProject({ themeId: src.themeId, lang: src.lang, bride: bride || src.couple.bride.short, groom: groom || src.couple.groom.short });
    const blank = defaultProject({ themeId: src.themeId }).events[0];
    p.events = src.events.map((e) => ({ ...structuredClone(e), date: blank.date, venue: blank.venue, address: blank.address, mapUrl: blank.mapUrl, qr: blank.qr, map: blank.map }));
    // couple (nickname included) and families start blank from defaultProject
    p.texts = structuredClone(src.texts);
    for (const k of PERSONAL_TEXTS) delete p.texts[k];
    p.pieces = structuredClone(src.pieces);
    for (const piece of Object.values(p.pieces)) piece.inOrder = false;
    p.id = await claimId(p.couple.bride.short, p.couple.groom.short);
    return write(p);
  }

  // Archive and restore bump updatedAt, so a project tab still open on the old state gets a conflict.
  function archive(id, archived) {
    if (!isSafeId(id)) return Promise.reject(new ProjectError("Unknown project", "not_found"));
    return enqueue(id, async () => {
      const p = await read(id);
      p.archived = !!archived;
      p.updatedAt = nextStamp(p.updatedAt);
      return writeNow(p);
    });
  }

  async function addPhoto(id, name, bytes) {
    await read(id);
    const clean = safeFileName(name);
    if (!clean) throw new ProjectError("Photo needs a file name");
    if (bytes.length > MAX_PHOTO) throw new ProjectError("Photo is larger than 25 MB", "too_large");
    const kind = sniffImage(bytes);
    if (!kind) throw new ProjectError("Photo must be a JPEG, PNG or WebP image");
    const dir = path.join(projectDir(dataDir, id), "photos");
    await fs.mkdir(dir, { recursive: true });
    const taken = new Set((await fs.readdir(dir)).map((n) => n.toLowerCase()));
    const dot = clean.lastIndexOf(".");
    const stem = dot > 0 ? clean.slice(0, dot) : clean;
    // The stored extension always matches the sniffed type, so it can only ever be served as that image.
    const given = dot > 0 ? clean.slice(dot) : "";
    const ext = EXT_KIND[given.toLowerCase()] === kind ? given : `.${kind}`;
    for (let n = 1; ; n++) {
      const candidate = n === 1 ? `${stem}${ext}` : `${stem}-${n}${ext}`;
      if (taken.has(candidate.toLowerCase())) continue;
      try {
        await fs.writeFile(path.join(dir, candidate), bytes, { flag: "wx" });
        return candidate;
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
        taken.add(candidate.toLowerCase());
      }
    }
  }

  function photoPath(id, name) {
    const clean = safeFileName(name);
    if (!isSafeId(id) || !clean) throw new ProjectError("Unknown project", "not_found");
    return path.join(projectDir(dataDir, id), "photos", clean);
  }

  return { list, create, read, save, duplicate, archive, addPhoto, appendPhoto, photoPath };
}
