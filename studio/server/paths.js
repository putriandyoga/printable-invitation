import path from "node:path";
import { isReservedName } from "../shared/project.js";

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const isSafeId = (id) => typeof id === "string" && ID.test(id) && !isReservedName(id);

// Strip any directory part and odd characters; null if nothing usable is left.
export function safeFileName(name) {
  if (typeof name !== "string") return null;
  const base = path.win32.basename(path.posix.basename(name.replace(/\\/g, "/")));
  const clean = base.replace(/[. ]+$/, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[.-]+/, "");
  const trimmed = clean.replace(/[. ]+$/, "");
  if (!trimmed || trimmed.length > 120) return null;
  const stem = trimmed.split(".")[0].replace(/[. ]+$/, "");
  return isReservedName(stem) ? `photo-${trimmed}` : trimmed;
}

export const projectsDir = (dataDir) => path.join(dataDir, "projects");
export const projectDir = (dataDir, id) => path.join(projectsDir(dataDir), id);
