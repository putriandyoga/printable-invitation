import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";

const versionParts = (dir) => (/^gs(\d+(?:\.\d+)*)$/.exec(dir) || [])[1]?.split(".").map(Number);

function compare(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d;
  }
  return 0;
}

export function findGhostscript({ env = process.env, platform = process.platform, exists = fs.existsSync, listDir = (dir) => fs.readdirSync(dir) } = {}) {
  const win = platform === "win32";
  const p = win ? path.win32 : path.posix;
  const pathVar = env.PATH ?? env.Path ?? env.path ?? "";
  const exe = win ? "gswin64c.exe" : "gs";
  for (const dir of pathVar.split(win ? ";" : ":").filter(Boolean)) {
    const full = p.join(dir, exe);
    if (exists(full)) return full;
  }
  if (!win) return null;
  const root = "C:\\Program Files\\gs";
  let dirs;
  try {
    dirs = listDir(root);
  } catch {
    return null;
  }
  const found = dirs
    .map((d) => ({ d, v: versionParts(d) }))
    .filter((x) => x.v && exists(p.join(root, x.d, "bin", exe)))
    .sort((a, b) => compare(b.v, a.v));
  return found.length ? p.join(root, found[0].d, "bin", exe) : null;
}

export function toCmyk(gsPath, inFile, outFile) {
  const args = ["-dSAFER", "-dBATCH", "-dNOPAUSE", "-sDEVICE=pdfwrite", "-sColorConversionStrategy=CMYK", "-sProcessColorModel=DeviceCMYK", "-dCompatibilityLevel=1.6", "-o", outFile, inFile];
  return new Promise((resolve, reject) => {
    execFile(gsPath, args, { timeout: 120000, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (!err) return resolve();
      if (err.killed) return reject(new Error("Ghostscript took longer than 2 minutes"));
      const first = String(stderr || stdout || "").split(/\r?\n/).find((l) => l.trim()) || err.message;
      reject(new Error(first.trim()));
    });
  });
}
