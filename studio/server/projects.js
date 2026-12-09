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

let tmpCounter = 0;
async function writeJsonAtomic(file, data) {
  const tmp = `${file}.${process.pid}.${++tmpCounter}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, file);
}

export function createStore(dataDir) {
  const file = (id) => path.join(projectDir(dataDir, id), "project.json");

  async function ids() {
    try {
      return (await fs.readdir(projectsDir(dataDir), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
    } catch {
      return [];
    }
  }

  async function read(id) {
    if (!isSafeId(id)) throw new ProjectError("Unknown project", "not_found");
    let text;
    try {
      text = await fs.readFile(file(id), "utf8");
    } catch (e) {
      if (e.code === "ENOENT") throw new ProjectError("Unknown project", "not_found");
      throw new ProjectError(`project.json for ${id} can't be read: ${e.message}`, "unreadable");
    }
    try {
      return { ...normalizeProject(JSON.parse(text)), id };
    } catch (e) {
      throw new ProjectError(`project.json for ${id} can't be read: ${e.message}`, "unreadable");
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
    await writeJsonAtomic(file(project.id), project);
    return project;
  }
  const write = (project) => enqueue(project.id, () => writeNow(project));

  // Read the latest project and add a stored photo name, all inside the write queue.
  function appendPhoto(id, name) {
    return enqueue(id, async () => {
      const p = await read(id);
      if (!p.photos.includes(name)) p.photos = [...p.photos, name];
      p.updatedAt = new Date().toISOString();
      return writeNow(p);
    });
  }

  async function save(project) {
    if (!project || !isSafeId(project.id)) throw new ProjectError("Unknown project", "not_found");
    await read(project.id);
    const p = normalizeProject(project);
    p.updatedAt = new Date().toISOString();
    return write(p);
  }

  async function create({ themeId, lang, bride, groom } = {}) {
    if (!themeId) throw new ProjectError("Project has no theme");
    const p = defaultProject({ themeId, lang, bride, groom });
    p.id = slugFor(bride, groom, new Set(await ids()));
    return write(p);
  }

  async function list() {
    const out = [];
    for (const id of await ids()) {
      try {
        const p = await read(id);
        out.push({ id, bride: p.couple.bride.short, groom: p.couple.groom.short, themeId: p.themeId, firstDate: firstDate(p.events), archived: !!p.archived, updatedAt: p.updatedAt });
      } catch {
        // unreadable project: skip
      }
    }
    return out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
  }

  async function duplicate(id, { bride, groom } = {}) {
    const src = await read(id);
    const now = new Date().toISOString();
    const p = structuredClone(src);
    if (bride) p.couple.bride.short = bride;
    if (groom) p.couple.groom.short = groom;
    p.id = slugFor(p.couple.bride.short, p.couple.groom.short, new Set(await ids()));
    p.createdAt = p.updatedAt = now;
    p.archived = false;
    for (const piece of Object.values(p.pieces)) piece.inOrder = false;
    await fs.cp(path.join(projectDir(dataDir, id), "photos"), path.join(projectDir(dataDir, p.id), "photos"), { recursive: true }).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
    return write(p);
  }

  async function archive(id, archived) {
    const p = await read(id);
    p.archived = !!archived;
    return save(p);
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
