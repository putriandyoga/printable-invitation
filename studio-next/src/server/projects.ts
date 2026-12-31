import fs from "node:fs/promises";
import path from "node:path";
import { ProjectError, defaultProject as defaultProjectJs, normalizeProject, slugFor } from "../engine/project.js";
import { firstDate } from "../engine/events.js";
import type { Project } from "../themes/types";
import { config } from "./config";
import { MAX_NAME, isSafeId, safeFileName, projectsDir, projectDir } from "./paths";
import { EXT_KIND, MAX_PHOTO, assertDecodable, makePreview, sniffImage } from "./photos";
import { isUnrenamedCopy } from "../utils/copy";
import { EVENT_PREFIX, forgetEventImage, recordEventImage, referencedFiles, restore, sweep, trashedNames } from "./trash";

// The JS engine's inferred parameter type leaves out themeId; spell the real one.
const defaultProject = defaultProjectJs as (o?: { themeId?: string; lang?: string; bride?: string; groom?: string }) => Project;

// A project saved before themes existed has no themeId: it was the Sunflower set.
export const LEGACY_THEME_ID = "sunflower";

export type ProjectSummary = {
  id: string; themeId: string; bride: string; groom: string; date: string; updatedAt: string; archived: boolean; cover?: string;
  /** A Duplicate whose short names are still the ones it was made with. */
  copy?: boolean;
};
export type BrokenProject = { id: string; error: string };

// Windows briefly locks files that antivirus, indexing or backup tools are reading; a rename
// over such a file fails with one of these and works a moment later.
const BUSY = new Set(["EPERM", "EACCES", "EBUSY"]);
const RENAME_TRIES = 10;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Io = typeof fs;
let tmpCounter = 0;
// Write to a tmp file, flush it to disk, keep the previous version as .bak (best effort), then
// rename over the real file, retrying while Windows holds it (about 1 s in all). On failure the
// tmp file is removed and the old file is left as it was.
async function writeJsonAtomic(io: Io, file: string, data: unknown) {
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
        if (!BUSY.has((e as NodeJS.ErrnoException).code ?? "") || i >= RENAME_TRIES) throw e;
        await sleep(20 * i);
      }
    }
  } finally {
    if (!renamed) await io.rm(tmp, { force: true }).catch(() => {});
  }
}

export const CONFLICT_MESSAGE = "This couple was changed in another window. Reload to see the latest.";

// A stamp strictly later than the stored one, so two saves in the same millisecond still differ.
function nextStamp(prev: string) {
  const now = Date.now();
  const last = Date.parse(prev);
  return new Date(Number.isFinite(last) && last >= now ? last + 1 : now).toISOString();
}

// Stored photos first, then any new names, minus the ones the client has just removed.
const unionPhotos = (stored: string[], given: string[], removed: string[] = []) =>
  [...stored, ...given.filter((f) => !stored.includes(f))].filter((f) => !removed.includes(f));

/**
 * Which `texts` keys survive "Duplicate".
 *
 * A duplicate copies the order setup, not the couple. Texts are kept when they are generic
 * wording (schedule, menu, guest-book prompts and questions, table heads, wish-card questions
 * and rows, every theme label) and dropped when the last segment of the key names something
 * personal: love story, story, quote, venue map, letter, vows, promises, dearest. The match is
 * on the last dotted segment, case-insensitive and by substring, so `loveStory`,
 * `invitation.storyIntro` and `letter.dearest` all go while `guestBook.questions` stays.
 */
const PERSONAL = ["lovestory", "story", "quote", "venuemap", "letter", "vows", "promises", "dearest"];
export function keepOnDuplicate(key: string): boolean {
  const last = String(key).split(".").pop()!.toLowerCase();
  return !PERSONAL.some((w) => last.includes(w));
}

const unreadable = (id: string, e: Error & { code?: string }, reason: string) =>
  Object.assign(new ProjectError(`project.json for ${id} can't be read: ${e.message}`, "unreadable"), { reason });

type PhotoRole = "prewedding" | "other";

// `options.fs` replaces node:fs/promises for project.json writes (tests use it to fake a failing disk).
export function createStore(dataDir: string, { fs: io = fs }: { fs?: Io } = {}) {
  const file = (id: string) => path.join(projectDir(dataDir, id), "project.json");

  async function ids(): Promise<string[]> {
    try {
      return (await fs.readdir(projectsDir(dataDir), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
    } catch {
      return [];
    }
  }

  // `stamped` is false when the stored file never had an updatedAt (an old project): such a
  // project can be saved without a conflict check.
  async function readStored(id: string): Promise<{ project: Project; stamped: boolean }> {
    if (!isSafeId(id)) throw new ProjectError("Unknown project", "not_found");
    let text: string;
    try {
      text = await fs.readFile(file(id), "utf8");
    } catch (e) {
      const err = e as NodeJS.ErrnoException;
      if (err.code === "ENOENT") throw new ProjectError("Unknown project", "not_found");
      throw unreadable(id, err, `project.json can't be read (${err.code || err.message})`);
    }
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (e) {
      throw unreadable(id, e as Error, "project.json is damaged");
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw unreadable(id, new Error("not an object"), "project.json is damaged");
    try {
      // Legacy: no themeId means Sunflower. Done here so the engine stays strict.
      const withTheme = raw.themeId ? raw : { ...raw, themeId: LEGACY_THEME_ID };
      const project = { ...normalizeProject(withTheme), id } as Project;
      if (!project.photoMeta || typeof project.photoMeta !== "object") project.photoMeta = {};
      // a file written before createdAt existed: a stable one (its updatedAt, else the file's last
      // change), not the time of this read, so the editor's unsaved edits stay tied to the couple
      if (typeof raw.createdAt !== "string" || Number.isNaN(Date.parse(raw.createdAt))) {
        project.createdAt = typeof raw.updatedAt === "string" && !Number.isNaN(Date.parse(raw.updatedAt)) ? raw.updatedAt : (await fs.stat(file(id))).mtime.toISOString();
      }
      return { project, stamped: typeof raw.updatedAt === "string" && !Number.isNaN(Date.parse(raw.updatedAt)) };
    } catch (e) {
      throw unreadable(id, e as Error, "project.json can't be read");
    }
  }
  // Reading a project brings back from trash/ any file it names that photos/ lacks (a .bak put
  // back by hand, say).
  async function get(id: string) {
    const { project } = await readStored(id);
    await restore(projectDir(dataDir, id), referencedFiles(project)).catch(() => []);
    return project;
  }

  // Writes to one project land in order, one at a time.
  const queues = new Map<string, Promise<unknown>>();
  function enqueue<T>(id: string, run: () => Promise<T>): Promise<T> {
    const prev = queues.get(id) || Promise.resolve();
    const next = prev.then(run, run);
    const tail = next.catch(() => {});
    queues.set(id, tail);
    void tail.then(() => queues.get(id) === tail && queues.delete(id));
    return next;
  }
  async function writeNow(project: Project) {
    await fs.mkdir(path.join(projectDir(dataDir, project.id), "photos"), { recursive: true });
    await writeJsonAtomic(io, file(project.id), project);
    return project;
  }
  const write = (project: Project) => enqueue(project.id, () => writeNow(project));

  // Record a stored photo name, inside the write queue. updatedAt is left alone: it is the edit
  // token an open tab sends back with its next save, and photos are merged on save anyway, so an
  // upload must not turn that save into a conflict.
  function recordPhoto(id: string, name: string, role: PhotoRole) {
    return enqueue(id, async () => {
      const p = await get(id);
      if (!p.photos.includes(name)) p.photos = [...p.photos, name];
      p.photoMeta = { ...p.photoMeta, [name]: { role } };
      return writeNow(p);
    });
  }

  // The incoming project's updatedAt is the version the editor last saw. If the stored one is
  // newer, someone else saved (another tab, an archive): refuse with "conflict". The check runs
  // inside the write queue, so two saves from the same version can't both land.
  async function save(project: Project, { removedPhotos = [] }: { removedPhotos?: string[] } = {}) {
    if (!project || !isSafeId(project.id)) throw new ProjectError("Unknown project", "not_found");
    const p = normalizeProject(project) as Project;
    const given = project.updatedAt;
    return enqueue(p.id, async () => {
      const { project: stored, stamped } = await readStored(p.id);
      if (stamped) {
        const seen = Date.parse(given);
        if (Number.isNaN(seen)) throw new ProjectError("Save needs the updatedAt the editor last loaded");
        if (seen < Date.parse(stored.updatedAt)) throw new ProjectError(CONFLICT_MESSAGE, "conflict");
      }
      p.photos = unionPhotos(stored.photos, Array.isArray(p.photos) ? p.photos : [], removedPhotos);
      const meta: Record<string, { role: PhotoRole }> = {};
      const incoming = project.photoMeta && typeof project.photoMeta === "object" ? project.photoMeta : {};
      // The editor's role wins (the Photos tab sets it); a photo it hasn't seen yet keeps the stored one.
      const valid = (m: unknown) => (m && (m as { role?: string }).role && ["prewedding", "other"].includes((m as { role: string }).role) ? (m as { role: PhotoRole }) : undefined);
      for (const f of p.photos as string[]) meta[f] = valid(incoming[f]) || valid(stored.photoMeta[f]) || { role: "prewedding" };
      p.photoMeta = meta;
      p.updatedAt = nextStamp(stored.updatedAt);
      const saved = await writeNow(p);
      // QR and map images neither project.json nor project.json.bak names any more go to trash/.
      // A save without events (normalizeProject filled in the defaults) moves nothing.
      if (Array.isArray(project.events)) {
        const bak = await fs.readFile(`${file(p.id)}.bak`, "utf8").then(JSON.parse).catch(() => null);
        await sweep(projectDir(dataDir, p.id), referencedFiles(saved, stored, bak)).catch(() => []);
      }
      return saved;
    });
  }

  // Deletes one stored image and its preview (best effort: a file already gone is fine). Only for
  // a file just written that no project can name yet.
  async function removeFile(id: string, name: string) {
    const dir = path.join(projectDir(dataDir, id), "photos");
    await Promise.all([fs.rm(path.join(dir, name), { force: true }), fs.rm(path.join(dir, ".preview", name), { force: true })]).catch(() => {});
  }

  // Claim a fresh project folder: mkdir without `recursive` fails with EEXIST if another
  // create got there first, and then the next slug is tried.
  async function claimId(bride: string, groom: string) {
    await fs.mkdir(projectsDir(dataDir), { recursive: true });
    const taken = new Set(await ids());
    for (;;) {
      const id = slugFor(bride, groom, taken);
      try {
        await fs.mkdir(projectDir(dataDir, id));
        return id as string;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
        taken.add(id);
      }
    }
  }

  // Write a brand-new project; if that fails, don't leave the claimed empty folder behind.
  async function writeClaimed(p: Project) {
    try {
      return await write(p);
    } catch (e) {
      await fs.rm(projectDir(dataDir, p.id), { recursive: true, force: true }).catch(() => {});
      throw e;
    }
  }

  async function create({ themeId, lang, bride, groom }: { themeId?: string; lang?: string; bride?: string; groom?: string } = {}) {
    if (!themeId) throw new ProjectError("Project has no theme");
    const p = defaultProject({ themeId, lang, bride, groom });
    p.photoMeta = {};
    p.id = await claimId(bride || "", groom || "");
    return writeClaimed(p);
  }

  // Readable projects first, newest first; unreadable ones follow as { id, error }.
  async function list({ archived = false }: { archived?: boolean } = {}): Promise<(ProjectSummary | BrokenProject)[]> {
    const out: ProjectSummary[] = [];
    const broken: BrokenProject[] = [];
    for (const id of await ids()) {
      try {
        const p = await get(id);
        if (p.archived && !archived) continue;
        const cover = p.photos.find((f: string) => p.photoMeta[f]?.role !== "other") ?? p.photos[0];
        out.push({
          id, themeId: p.themeId, bride: p.couple.bride.short, groom: p.couple.groom.short,
          date: firstDate(p.events), updatedAt: p.updatedAt, archived: !!p.archived, ...(cover ? { cover } : {}),
          ...(isUnrenamedCopy(p) ? { copy: true } : {}),
        });
      } catch (e) {
        const err = e as ProjectError & { reason?: string };
        broken.push({ id, error: err.code === "not_found" ? "project.json is missing" : err.reason || "project.json can't be read" });
      }
    }
    out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    broken.sort((a, b) => (a.id < b.id ? -1 : 1));
    return [...out, ...broken];
  }

  // Only the order setup is copied: theme, language, religion, pieces with their options and the
  // generic texts (see keepOnDuplicate). The couple, dates and places, families and photos start
  // blank; the events keep their structure (type, name, start and end time).
  async function duplicate(id: string, { bride, groom }: { bride?: string; groom?: string } = {}) {
    const src = await get(id);
    const p = defaultProject({ themeId: src.themeId, lang: src.lang, bride: bride || src.couple.bride.short, groom: groom || src.couple.groom.short });
    const blank = defaultProject({ themeId: src.themeId }).events[0];
    p.events = src.events.map((e: Project) => ({ ...structuredClone(e), date: blank.date, venue: blank.venue, address: blank.address, mapUrl: blank.mapUrl, qr: blank.qr, map: blank.map }));
    p.religious = structuredClone(src.religious);
    p.texts = Object.fromEntries(Object.entries(structuredClone(src.texts)).filter(([k]) => keepOnDuplicate(k)));
    p.pieces = structuredClone(src.pieces);
    for (const piece of Object.values(p.pieces) as Project[]) piece.inOrder = false;
    p.photoMeta = {};
    // marks the copy "(copy)" in the list and its page until the names are changed
    p.copyOf = { id: src.id, bride: p.couple.bride.short, groom: p.couple.groom.short };
    p.id = await claimId(p.couple.bride.short, p.couple.groom.short);
    return writeClaimed(p);
  }

  // Archive and restore bump updatedAt, so a project tab still open on the old state gets a conflict.
  function archive(id: string, archived = true) {
    if (!isSafeId(id)) return Promise.reject(new ProjectError("Unknown project", "not_found"));
    return enqueue(id, async () => {
      const p = await get(id);
      p.archived = !!archived;
      p.updatedAt = nextStamp(p.updatedAt);
      return writeNow(p);
    });
  }

  // Stores the original untouched and, for couple photos, a 1600 px preview in photos/.preview/.
  // `for: "qr" | "map"` stores the file but does not add it to the project's photos.
  async function addPhoto(id: string, name: string, bytes: Buffer, { for: purpose }: { for?: "qr" | "map" } = {}) {
    await get(id);
    const clean = safeFileName(name);
    if (!clean) throw new ProjectError("Photo needs a file name");
    if (bytes.length > MAX_PHOTO) throw new ProjectError("Photo is larger than 25 MB", "too_large");
    const kind = sniffImage(bytes);
    if (!kind) throw new ProjectError("Photo must be a JPEG, PNG or WebP image", "unsupported");
    await assertDecodable(bytes);
    const preview = purpose ? null : await makePreview(bytes, kind);
    const dir = path.join(projectDir(dataDir, id), "photos");
    await fs.mkdir(path.join(dir, ".preview"), { recursive: true });
    // a name in trash/ is taken too, so a file put back never meets another of its name
    const taken = new Set([...(await fs.readdir(dir)).map((n) => n.toLowerCase()), ...(await trashedNames(projectDir(dataDir, id)))]);
    const dot = clean.lastIndexOf(".");
    // QR and map images are named event-..., and couple photos never are (see trash.ts)
    const bare = dot > 0 ? clean.slice(0, dot) : clean;
    const stem = purpose ? `${EVENT_PREFIX}${bare}` : bare.toLowerCase().startsWith(EVENT_PREFIX) ? `photo-${bare}` : bare;
    // The stored extension always matches the sniffed type, so it can only ever be served as that image.
    const given = dot > 0 ? clean.slice(dot) : "";
    const ext = EXT_KIND[given.toLowerCase()] === kind ? given : `.${kind}`;
    for (let n = 1; ; n++) {
      // the stem is shortened, never the prefix, suffix or extension, so the name stays servable
      const suffix = n === 1 ? "" : `-${n}`;
      const candidate = `${stem.slice(0, MAX_NAME - suffix.length - ext.length)}${suffix}${ext}`;
      if (taken.has(candidate.toLowerCase())) continue;
      try {
        await fs.writeFile(path.join(dir, candidate), bytes, { flag: "wx" });
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
        taken.add(candidate.toLowerCase());
        continue;
      }
      try {
        if (preview) await fs.writeFile(path.join(dir, ".preview", candidate), preview);
        // only files uploaded as a QR or map image are ever moved to trash/ (see trash.ts)
        if (purpose) await enqueue(id, () => recordEventImage(projectDir(dataDir, id), candidate));
        else {
          await enqueue(id, () => forgetEventImage(projectDir(dataDir, id), candidate));
          await recordPhoto(id, candidate, "prewedding");
        }
      } catch (e) {
        // not recorded: take the file away again, so no stray photo is left in the folder
        await removeFile(id, candidate);
        throw e;
      }
      return { file: candidate };
    }
  }

  // The files in a couple's photos folder (couple photos, QR and map images), not the previews.
  async function photoFiles(id: string): Promise<string[]> {
    await get(id);
    const entries = await fs.readdir(path.join(projectDir(dataDir, id), "photos"), { withFileTypes: true }).catch(() => []);
    return entries.filter((d) => d.isFile() && safeFileName(d.name) === d.name).map((d) => d.name).sort();
  }

  // A couple brought in from a project.json or a zip. It always gets a fresh id (the slug of the
  // names, `-2`, `-3` ... when taken) and never replaces an existing couple. A missing themeId
  // becomes Sunflower. `photos` lists the couple's photos, in the project's order, and only the
  // files that really arrived stay; every other file is kept on disk (QR and map images).
  async function importProject(raw: unknown, files: { name: string; bytes: Buffer }[] = []) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new ProjectError("That file is not a couple's project.");
    const src = raw as Record<string, unknown>;
    const given: string[] = Array.isArray(src.photos) ? src.photos.filter((f): f is string => typeof f === "string") : [];
    const meta = src.photoMeta && typeof src.photoMeta === "object" && !Array.isArray(src.photoMeta) ? (src.photoMeta as Record<string, { role?: string }>) : {};
    // check every image first, so a bad one imports nothing
    const checked: { name: string; bytes: Buffer; preview: Buffer | null }[] = [];
    for (const f of files) {
      if (safeFileName(f.name) !== f.name) throw new ProjectError(`Unsafe photo name: ${f.name.slice(0, 80)}`);
      if (f.bytes.length > MAX_PHOTO) throw new ProjectError(`${f.name} is larger than 25 MB`, "too_large");
      const kind = sniffImage(f.bytes);
      if (!kind) throw new ProjectError(`${f.name} must be a JPEG, PNG or WebP image`, "unsupported");
      if (EXT_KIND[f.name.slice(f.name.lastIndexOf(".")).toLowerCase()] !== kind) throw new ProjectError(`${f.name} is not the image type its name says`, "unsupported");
      await assertDecodable(f.bytes, Infinity);
      checked.push({ ...f, preview: await makePreview(f.bytes, kind) });
    }
    const here = new Set(checked.map((f) => f.name));
    const photos = [...new Set(given)].filter((f) => here.has(f));
    const missing = given.filter((f) => !here.has(f));
    // an event's QR code or venue map is a file in photos/ too, kept out of the photo list
    const images: string[] = [];
    for (const e of Array.isArray(src.events) ? src.events : []) {
      for (const k of ["qr", "map"] as const) {
        const f = (e as Record<string, unknown> | null)?.[k];
        if (typeof f === "string" && f && !here.has(f) && !images.includes(f)) images.push(f);
      }
    }

    const p = normalizeProject({ ...src, themeId: typeof src.themeId === "string" && src.themeId ? src.themeId : LEGACY_THEME_ID }) as Project;
    p.photos = photos;
    p.photoMeta = Object.fromEntries(photos.map((f) => [f, { role: meta[f]?.role === "other" ? "other" : "prewedding" }]));
    p.archived = false;
    p.updatedAt = new Date().toISOString();
    p.id = await claimId(p.couple.bride.short, p.couple.groom.short);
    try {
      const dir = path.join(projectDir(dataDir, p.id), "photos");
      await fs.mkdir(path.join(dir, ".preview"), { recursive: true });
      for (const f of checked) {
        await fs.writeFile(path.join(dir, f.name), f.bytes);
        if (f.preview && photos.includes(f.name)) await fs.writeFile(path.join(dir, ".preview", f.name), f.preview);
      }
    } catch (e) {
      await fs.rm(projectDir(dataDir, p.id), { recursive: true, force: true }).catch(() => {});
      throw e;
    }
    return { project: await writeClaimed(p), missingPhotos: missing, missingImages: images };
  }

  function photoPath(id: string, name: string, { preview = false }: { preview?: boolean } = {}) {
    if (!isSafeId(id)) throw new ProjectError("Unknown project", "not_found");
    const clean = safeFileName(name);
    if (!clean || clean !== name) throw new ProjectError("Unsafe photo name");
    return path.join(projectDir(dataDir, id), "photos", ...(preview ? [".preview"] : []), clean);
  }

  return { list, create, get, save, duplicate, archive, addPhoto, photoPath, photoFiles, importProject };
}

export type Store = ReturnType<typeof createStore>;

// One store per data dir for the Route Handlers; DATA_DIR is read on every request.
const stores = new Map<string, Store>();
export function getStore(): Store {
  const dir = config.dataDir;
  let s = stores.get(dir);
  if (!s) stores.set(dir, (s = createStore(dir)));
  return s;
}
