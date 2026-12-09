import path from "node:path";

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const isSafeId = (id) => typeof id === "string" && ID.test(id);

// Strip any directory part and odd characters; null if nothing usable is left.
export function safeFileName(name) {
  if (typeof name !== "string") return null;
  const base = path.win32.basename(path.posix.basename(name.replace(/\\/g, "/")));
  const clean = base.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[.-]+/, "");
  return clean && clean.length <= 120 ? clean : null;
}

export const projectsDir = (dataDir) => path.join(dataDir, "projects");
export const projectDir = (dataDir, id) => path.join(projectsDir(dataDir), id);
