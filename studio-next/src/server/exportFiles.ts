// A couple's exported PDFs: list them and find one by name, never outside exports/.
import fs from "node:fs/promises";
import path from "node:path";
import { ProjectError } from "../engine/project.js";
import { config } from "./config";
import { isSafeId, projectDir, safeFileName } from "./paths";

export type ExportFile = { name: string; size: number; modified: string; cmyk: boolean; bleed: boolean };

const exportsDir = (id: string) => path.join(projectDir(config.dataDir, id), "exports");

// The full path of exports/<name>; the name must be a plain PDF file name.
export function exportFilePath(id: string, name: string): string {
  if (!isSafeId(id)) throw new ProjectError("That couple doesn't exist", "not_found");
  if (typeof name !== "string" || safeFileName(name) !== name || !name.toLowerCase().endsWith(".pdf")) {
    throw new ProjectError("That file isn't one of this couple's exports");
  }
  const dir = exportsDir(id);
  const full = path.join(dir, name);
  if (path.dirname(full) !== dir) throw new ProjectError("That file isn't one of this couple's exports");
  return full;
}

// "exports/<name>" (as an export reports it) or a bare name -> the bare name, or null.
export function exportNameOf(rel: unknown): string | null {
  if (typeof rel !== "string") return null;
  const m = /^(?:exports[\\/])?([^\\/:]+)$/.exec(rel);
  if (!m || m[1] === "." || m[1] === ".." || path.isAbsolute(rel)) return null;
  return m[1];
}

// Newest first.
export async function listExports(id: string): Promise<ExportFile[]> {
  if (!isSafeId(id)) throw new ProjectError("That couple doesn't exist", "not_found");
  const dir = exportsDir(id);
  const names = await fs.readdir(dir).catch(() => [] as string[]);
  const out: ExportFile[] = [];
  for (const name of names) {
    if (!name.toLowerCase().endsWith(".pdf") || safeFileName(name) !== name) continue;
    const st = await fs.stat(path.join(dir, name)).catch(() => null);
    if (!st || !st.isFile()) continue;
    out.push({ name, size: st.size, modified: st.mtime.toISOString(), cmyk: name.endsWith("-cmyk.pdf"), bleed: /-bleed(-\d+)?(-cmyk)?\.pdf$/.test(name) });
  }
  return out.sort((a, b) => b.modified.localeCompare(a.modified) || b.name.localeCompare(a.name));
}
