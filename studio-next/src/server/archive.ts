import { unzipSync, zipSync, type Zippable } from "fflate";
import { ProjectError } from "../engine/project.js";
import { safeFileName } from "./paths";

// Limits for an uploaded zip: counted on what the zip says it holds and checked again on what came out.
export const MAX_ENTRIES = 500;
export const MAX_UNCOMPRESSED = 200 * 1024 * 1024;
export const MAX_UPLOAD = 220 * 1024 * 1024;

export type PhotoFile = { name: string; bytes: Buffer };
export type ProjectArchive = { project: unknown; photos: PhotoFile[] };

export const isZip = (b: Uint8Array) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05) && (b[3] === 0x04 || b[3] === 0x06);

// The photo's file name for a `photos/<name>` entry, or null for any other entry name.
// Rejects traversal, absolute and Windows-style paths before anything is looked at.
function entryKind(name: string): { kind: "project" } | { kind: "photo"; file: string } | { kind: "dir" } | null {
  if (name.includes("\\") || name.includes("\0") || name.startsWith("/") || /^[A-Za-z]:/.test(name)) return null;
  if (name.split("/").includes("..") || name.split("/").includes(".")) return null;
  if (name === "project.json") return { kind: "project" };
  if (name === "photos/") return { kind: "dir" };
  const m = /^photos\/([^/]+)$/.exec(name);
  if (m && safeFileName(m[1]) === m[1]) return { kind: "photo", file: m[1] };
  return null;
}

const bad = (message: string) => new ProjectError(message, "invalid");

/** Reads a studio zip: `project.json` and `photos/<file>` only. Throws a 400 ProjectError otherwise. */
export function readZip(bytes: Uint8Array): ProjectArchive {
  const names: string[] = [];
  let total = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        if (++names.length > MAX_ENTRIES) throw bad(`The zip holds more than ${MAX_ENTRIES} files.`);
        total += f.originalSize;
        if (total > MAX_UNCOMPRESSED) throw bad("The zip is larger than 200 MB once unpacked.");
        const k = entryKind(f.name);
        if (!k) throw bad(`The zip has a file this studio does not use: ${f.name.slice(0, 80)}`);
        return k.kind !== "dir";
      },
    });
  } catch (e) {
    if (e instanceof ProjectError) throw e;
    throw bad("That zip could not be read.");
  }
  const actual = Object.values(files).reduce((n, f) => n + f.length, 0);
  if (actual > MAX_UNCOMPRESSED) throw bad("The zip is larger than 200 MB once unpacked.");
  const projectBytes = files["project.json"];
  if (!projectBytes) throw bad("The zip has no project.json.");
  let project: unknown;
  try {
    project = JSON.parse(Buffer.from(projectBytes).toString("utf8"));
  } catch {
    throw bad("project.json in the zip is not valid JSON.");
  }
  const photos: PhotoFile[] = [];
  for (const [name, data] of Object.entries(files)) {
    const k = entryKind(name);
    if (k && k.kind === "photo") photos.push({ name: k.file, bytes: Buffer.from(data) });
  }
  return { project, photos };
}

/** A zip of project.json and, when given, every photo under photos/. Photos are stored, not compressed again. */
export function writeZip(project: unknown, photos: PhotoFile[] = []): Buffer {
  const entries: Zippable = { "project.json": [Buffer.from(JSON.stringify(project, null, 2)), { level: 6 }] };
  for (const p of photos) {
    if (safeFileName(p.name) !== p.name) continue;
    entries[`photos/${p.name}`] = [p.bytes, { level: 0 }];
  }
  return Buffer.from(zipSync(entries));
}

/** Reads an upload that is either a zip or a bare project.json. */
export function readUpload(bytes: Buffer): ProjectArchive {
  if (isZip(bytes)) return readZip(bytes);
  try {
    return { project: JSON.parse(bytes.toString("utf8")), photos: [] };
  } catch {
    throw bad("That file is not a project .json or a studio .zip.");
  }
}

