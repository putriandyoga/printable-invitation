import path from "node:path";
import { isReservedName } from "../engine/project.js";

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const isSafeId = (id: unknown): id is string => typeof id === "string" && ID.test(id) && !isReservedName(id);

// Strip any directory part and odd characters; null if nothing usable is left.
/** The longest file name safeFileName passes, so the longest a stored photo may have. */
export const MAX_NAME = 120;

export function safeFileName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const base = path.win32.basename(path.posix.basename(name.replace(/\\/g, "/")));
  const clean = base.replace(/[. ]+$/, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[.-]+/, "");
  const trimmed = clean.replace(/[. ]+$/, "");
  if (!trimmed || trimmed.length > MAX_NAME) return null;
  const stem = trimmed.split(".")[0].replace(/[. ]+$/, "");
  return isReservedName(stem) ? `photo-${trimmed}` : trimmed;
}

export const projectsDir = (dataDir: string) => path.join(dataDir, "projects");
export const projectDir = (dataDir: string, id: string) => path.join(projectsDir(dataDir), id);
