import fs from "node:fs/promises";
import path from "node:path";
import { safeFileName } from "./paths";

// A couple's QR and map images that nothing uses any more go to the couple's own trash/ folder,
// never straight off the disk, and come back by themselves if the project needs them again.
// Only files uploaded as a QR or map image (listed in event-images.json) are ever moved: a couple
// photo, even one removed from Photos, stays where it is.
//
//   <couple>/photos/<name>           the files
//   <couple>/event-images.json       names uploaded with ?for=qr|map
//   <couple>/trash/<name>            moved here when unused; deleted after TRASH_DAYS
//
// Everything stays inside the couple's folder: every name must be its own safeFileName.

/** A file this young is never moved: its upload may still be on its way to being used. */
export const FRESH_MS = 10 * 60 * 1000;
/** Files that stayed unused this long in trash/ are deleted. */
export const TRASH_DAYS = 30;

const LIST = "event-images.json";
const safe = (f: unknown): f is string => typeof f === "string" && !!f && safeFileName(f) === f;

// Every string inside a value (piece options hold photo names and lists of them).
function strings(v: unknown, out: Set<string>) {
  if (typeof v === "string") out.add(v);
  else if (Array.isArray(v)) for (const x of v) strings(x, out);
  else if (v && typeof v === "object") for (const x of Object.values(v)) strings(x, out);
}

type Projectish = Record<string, unknown> | null | undefined;

/**
 * Every file name the projects may use: the photos and their photoMeta, each event's (hidden ones
 * too) QR and map, and any string in a piece's options.
 */
export function referencedFiles(...projects: Projectish[]): Set<string> {
  const all = new Set<string>();
  for (const p of projects) {
    if (!p) continue;
    if (Array.isArray(p.photos)) for (const f of p.photos) all.add(f);
    if (p.photoMeta && typeof p.photoMeta === "object") for (const f of Object.keys(p.photoMeta)) all.add(f);
    for (const list of [p.events, p.hiddenEvents]) {
      if (Array.isArray(list)) for (const e of list) if (e && typeof e === "object") for (const k of ["qr", "map"]) all.add((e as Record<string, unknown>)[k] as string);
    }
    if (p.pieces && typeof p.pieces === "object") for (const piece of Object.values(p.pieces)) strings((piece as Record<string, unknown>)?.options, all);
  }
  return new Set([...all].filter(safe));
}

async function readList(dir: string): Promise<string[]> {
  try {
    const list = JSON.parse(await fs.readFile(path.join(dir, LIST), "utf8"));
    return Array.isArray(list) ? list.filter(safe) : [];
  } catch {
    return [];
  }
}

/** Notes a file uploaded as a QR or map image (call inside the couple's write queue). */
export async function recordEventImage(dir: string, name: string) {
  const list = await readList(dir);
  if (list.includes(name) || !safe(name)) return;
  const tmp = path.join(dir, `${LIST}.${process.pid}.tmp`);
  await fs.writeFile(tmp, JSON.stringify([...list, name], null, 2));
  await fs.rename(tmp, path.join(dir, LIST));
}

const exists = (p: string) => fs.stat(p).then((s) => s, () => null);

/**
 * Moves the event images that `used` doesn't name, and that are older than FRESH_MS, to trash/;
 * deletes what has stayed unused in trash/ for TRASH_DAYS. Best effort: a file that can't be
 * moved stays where it is. Returns the names moved.
 */
export async function sweep(dir: string, used: Set<string>, now = Date.now()): Promise<string[]> {
  const photos = path.join(dir, "photos");
  const trash = path.join(dir, "trash");
  const moved: string[] = [];
  for (const name of await readList(dir)) {
    if (used.has(name)) continue;
    const st = await exists(path.join(photos, name));
    if (!st || !st.isFile() || now - st.mtimeMs < FRESH_MS) continue;
    try {
      await fs.mkdir(path.join(trash, ".preview"), { recursive: true });
      await fs.rename(path.join(photos, name), path.join(trash, name));
      // its time in trash/ counts from now
      const t = new Date(now);
      await fs.utimes(path.join(trash, name), t, t);
      await fs.rename(path.join(photos, ".preview", name), path.join(trash, ".preview", name)).catch(() => {});
      moved.push(name);
    } catch { /* left where it was */ }
  }
  const entries = await fs.readdir(trash, { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    if (!e.isFile() || !safe(e.name) || used.has(e.name)) continue;
    const st = await exists(path.join(trash, e.name));
    if (st && now - st.mtimeMs > TRASH_DAYS * 24 * 3600 * 1000) {
      await fs.rm(path.join(trash, e.name), { force: true }).catch(() => {});
      await fs.rm(path.join(trash, ".preview", e.name), { force: true }).catch(() => {});
    }
  }
  return moved;
}

/** Brings back from trash/ every file `wanted` names that photos/ lacks. Returns the names. */
export async function restore(dir: string, wanted: Set<string>): Promise<string[]> {
  const trash = path.join(dir, "trash");
  const inTrash = new Set(await fs.readdir(trash).catch(() => [] as string[]));
  if (!inTrash.size) return [];
  const photos = path.join(dir, "photos");
  const back: string[] = [];
  for (const name of wanted) {
    if (!inTrash.has(name) || (await exists(path.join(photos, name)))) continue;
    try {
      await fs.mkdir(path.join(photos, ".preview"), { recursive: true });
      await fs.rename(path.join(trash, name), path.join(photos, name));
      await fs.rename(path.join(trash, ".preview", name), path.join(photos, ".preview", name)).catch(() => {});
      back.push(name);
    } catch { /* another read got there first */ }
  }
  return back;
}
