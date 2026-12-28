// Ghostscript: finds the executable and converts an RGB PDF to DeviceCMYK.
// Ported from the old studio's server/ghostscript.js; the spec adds gswin32c on Windows.
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";

type Env = Record<string, string | undefined>;
type FindOptions = {
  env?: Env;
  platform?: NodeJS.Platform | string;
  exists?: (p: string) => boolean;
  listDir?: (dir: string) => string[];
};

const versionParts = (dir: string) => (/^gs(\d+(?:\.\d+)*)$/.exec(dir) || [])[1]?.split(".").map(Number);

function compare(a: number[], b: number[]) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d;
  }
  return 0;
}

const WINDOWS_EXES = ["gswin64c.exe", "gswin32c.exe"];

// The gs executable: on PATH first, then (Windows) the newest C:\Program Files\gs\gs<version>\bin.
export function findGhostscript({
  env = process.env,
  platform = process.platform,
  exists = fs.existsSync,
  listDir = (dir) => fs.readdirSync(dir),
}: FindOptions = {}): string | null {
  const win = platform === "win32";
  const p = win ? path.win32 : path.posix;
  const pathVar = env.PATH ?? env.Path ?? env.path ?? "";
  const exes = win ? WINDOWS_EXES : ["gs"];
  const dirs = pathVar.split(win ? ";" : ":").filter(Boolean);
  for (const exe of exes) {
    for (const dir of dirs) {
      const full = p.join(dir, exe);
      if (exists(full)) return full;
    }
  }
  if (!win) return null;
  const roots = ["C:\\Program Files\\gs", "C:\\Program Files (x86)\\gs"];
  for (const root of roots) {
    let entries: string[];
    try {
      entries = listDir(root);
    } catch {
      continue;
    }
    const found = entries
      .map((d) => ({ d, v: versionParts(d) }))
      .filter((x): x is { d: string; v: number[] } => !!x.v)
      .sort((a, b) => compare(b.v, a.v));
    for (const { d } of found) {
      for (const exe of WINDOWS_EXES) {
        const full = p.join(root, d, "bin", exe);
        if (exists(full)) return full;
      }
    }
  }
  return null;
}

// The Ghostscript the studio uses: GHOSTSCRIPT=none turns it off, GHOSTSCRIPT=<path> picks one,
// otherwise it is looked up as above.
export function ghostscriptPath(env: Env = process.env): string | null {
  const forced = env.GHOSTSCRIPT?.trim();
  if (forced === "none" || forced === "0" || forced === "false") return null;
  if (forced) return forced;
  return findGhostscript({ env });
}

export function toCmyk(gsPath: string, inFile: string, outFile: string): Promise<void> {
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
