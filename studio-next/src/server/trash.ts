import fs from "node:fs/promises";
import path from "node:path";
import { safeFileName } from "./paths";

// A couple's QR and map images that nothing uses any more go to the couple's own trash/ folder,
// never straight off the disk, and come back by themselves if the project needs them again.
// Only files uploaded as a QR or map image are ever moved: a couple photo, even one removed from
// Photos, stays where it is. Layer on layer, so no slip alone can move a photo:
//   - QR and map uploads are named EVENT_PREFIX..., and couple photos never are (addPhoto);
//   - event-images.json lists each QR or map upload with the time it was noted; storing a couple
//     photo under a name drops that name from the list;
//   - a file is not moved if any project version lists a photo of its name, or if it was written
//     after its list entry (another file under the same name);
//   - names are compared without letter case throughout (Windows and macOS disks ignore it).
//
//   <couple>/photos/<name>           the files
//   <couple>/event-images.json       [{ name, at }] for each upload with ?for=qr|map
//   <couple>/trash/<name>            moved here when unused; deleted after TRASH_DAYS
//
// Everything stays inside the couple's folder: every name must be its own safeFileName.

/** A file this young is never moved: its upload may still be on its way to being used. */
export const FRESH_MS = 10 * 60 * 1000;
/** Files that stayed unused this long in trash/ are deleted. */
export const TRASH_DAYS = 30;
/** Every QR or map upload's name starts with this; a couple photo's never does. */
export const EVENT_PREFIX = "event-";

const LIST = "event-images.json";
const safe = (f: unknown): f is string => typeof f === "string" && !!f && safeFileName(f) === f;
const low = (f: string) => f.toLowerCase();

// Every string inside a value (piece options hold photo names and lists of them).
function strings(v: unknown, out: Set<string>) {
  if (typeof v === "string") out.add(v);
  else if (Array.isArray(v)) for (const x of v) strings(x, out);
  else if (v && typeof v === "object") for (const x of Object.values(v)) strings(x, out);
}

type Projectish = Record<string, unknown> | null | undefined;

/** What the projects may use, lower-cased: every file name, and the couple photos' names apart. */
export type References = { files: Set<string>; photos: Set<string> };

/**
 * Every file name the projects may use: the photos and their photoMeta, each event's (hidden ones
 * too) QR and map, and any string in a piece's options.
 */
export function referencedFiles(...projects: Projectish[]): References {
  const all = new Set<string>();
  const photos = new Set<string>();
  for (const p of projects) {
    if (!p) continue;
    if (Array.isArray(p.photos)) for (const f of p.photos) photos.add(f);
    if (p.photoMeta && typeof p.photoMeta === "object") for (const f of Object.keys(p.photoMeta)) photos.add(f);
    for (const list of [p.events, p.hiddenEvents]) {
      if (Array.isArray(list)) for (const e of list) if (e && typeof e === "object") for (const k of ["qr", "map"]) all.add((e as Record<string, unknown>)[k] as string);
    }
    if (p.pieces && typeof p.pieces === "object") for (const piece of Object.values(p.pieces)) strings((piece as Record<string, unknown>)?.options, all);
  }
  const named = (s: Set<string>) => new Set([...s].filter((f) => typeof f === "string").map(low));
  return { files: new Set([...named(all), ...named(photos)]), photos: named(photos) };
}

type Entry = { name: string; at: number };

async function readList(dir: string): Promise<Entry[]> {
  try {
    const list = JSON.parse(await fs.readFile(path.join(dir, LIST), "utf8"));
    if (!Array.isArray(list)) return [];
    // an entry without its time (written before times were kept) counts as noted at time 0, so
    // any file on disk is newer than it and is never moved
    return list.map((e) => (typeof e === "string" ? { name: e, at: 0 } : e)).filter((e) => e && safe(e.name) && typeof e.at === "number");
  } catch {
    return [];
  }
}
async function writeList(dir: string, list: Entry[]) {
  const tmp = path.join(dir, `${LIST}.${process.pid}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(list, null, 2));
  await fs.rename(tmp, path.join(dir, LIST));
}

/** Notes a file uploaded as a QR or map image (call inside the couple's write queue). */
export async function recordEventImage(dir: string, name: string, now = Date.now()) {
  if (!safe(name)) return;
  const list = (await readList(dir)).filter((e) => low(e.name) !== low(name));
  await writeList(dir, [...list, { name, at: now }]);
}

/** A couple photo is stored under `name`: it is no QR or map image (call inside the write queue). */
export async function forgetEventImage(dir: string, name: string) {
  const list = await readList(dir);
  const kept = list.filter((e) => low(e.name) !== low(name));
  if (kept.length !== list.length) await writeList(dir, kept);
}

/** The names in a couple's trash/, lower-cased (an upload must not take one). */
export async function trashedNames(dir: string): Promise<Set<string>> {
  return new Set((await fs.readdir(path.join(dir, "trash")).catch(() => [] as string[])).map(low));
}

// The entry of `folder` named `name` without regard to letter case, if there is one.
async function find(folder: string, name: string) {
  const names = await fs.readdir(folder).catch(() => [] as string[]);
  return names.find((n) => n === name) ?? names.find((n) => low(n) === low(name)) ?? null;
}
const stat = (p: string) => fs.stat(p).then((s) => s, () => null);

/**
 * Moves the event images that `refs` doesn't name, and that are older than FRESH_MS, to trash/;
 * deletes what has stayed unused in trash/ for TRASH_DAYS. Best effort: a file that can't be
 * moved stays where it is. Returns the names moved.
 */
export async function sweep(dir: string, refs: References, now = Date.now()): Promise<string[]> {
  const photos = path.join(dir, "photos");
  const trash = path.join(dir, "trash");
  const moved: string[] = [];
  const inTrash = await trashedNames(dir);
  for (const { name: listed, at } of await readList(dir)) {
    if (refs.files.has(low(listed)) || refs.photos.has(low(listed)) || inTrash.has(low(listed))) continue;
    const name = await find(photos, listed);
    if (!name || refs.files.has(low(name))) continue;
    const st = await stat(path.join(photos, name));
    // written after its entry: another file now has this name
    if (!st || !st.isFile() || now - st.mtimeMs < FRESH_MS || st.mtimeMs > at) continue;
    try {
      await fs.mkdir(path.join(trash, ".preview"), { recursive: true });
      await fs.rename(path.join(photos, name), path.join(trash, name));
    } catch {
      continue; // left where it was
    }
    try {
      // its time in trash/ counts from now
      const t = new Date(now);
      await fs.utimes(path.join(trash, name), t, t);
    } catch {
      // without a fresh time it could be purged at once: put it back
      await fs.rename(path.join(trash, name), path.join(photos, name)).catch(() => {});
      continue;
    }
    await fs.rename(path.join(photos, ".preview", name), path.join(trash, ".preview", name)).catch(() => {});
    inTrash.add(low(name));
    moved.push(name);
  }
  const entries = await fs.readdir(trash, { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    if (!e.isFile() || !safe(e.name) || refs.files.has(low(e.name))) continue;
    const st = await stat(path.join(trash, e.name));
    if (st && now - st.mtimeMs > TRASH_DAYS * 24 * 3600 * 1000) {
      await fs.rm(path.join(trash, e.name), { force: true }).catch(() => {});
      await fs.rm(path.join(trash, ".preview", e.name), { force: true }).catch(() => {});
    }
  }
  return moved;
}

/** Brings back from trash/ every file `wanted` names that photos/ lacks. Returns the names. */
export async function restore(dir: string, wanted: Set<string> | References): Promise<string[]> {
  const want = wanted instanceof Set ? new Set([...wanted].map(low)) : wanted.files;
  const trash = path.join(dir, "trash");
  const inTrash = await fs.readdir(trash).catch(() => [] as string[]);
  if (!inTrash.length) return [];
  const photos = path.join(dir, "photos");
  const here = new Set((await fs.readdir(photos).catch(() => [] as string[])).map(low));
  const back: string[] = [];
  for (const name of inTrash) {
    if (!want.has(low(name)) || here.has(low(name))) continue;
    try {
      await fs.mkdir(path.join(photos, ".preview"), { recursive: true });
      await fs.rename(path.join(trash, name), path.join(photos, name));
      await fs.rename(path.join(trash, ".preview", name), path.join(photos, ".preview", name)).catch(() => {});
      back.push(name);
    } catch { /* another read got there first */ }
  }
  return back;
}
