// "Open folder": shows an export in the computer's file manager. Only for the studio's own
// computer; a hosted studio (ALLOWED_HOSTS) offers download links instead.
import { execFile, spawn } from "node:child_process";
import path from "node:path";

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const hostname = (host: string) => (host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : host.split(":")[0]).toLowerCase();

// True when the request came to a loopback address (and, behind a trusted proxy, was meant for one).
export function isLocalRequest(req: Request, env: Record<string, string | undefined> = process.env): boolean {
  const host = req.headers.get("host") || "";
  if (!LOCAL.has(hostname(host))) return false;
  const fwd = env.TRUST_PROXY === "1" ? req.headers.get("x-forwarded-host") : null;
  return !fwd || LOCAL.has(hostname(fwd));
}

function launch(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    child.once("error", (e) => reject(new Error(`Couldn't open the folder: ${e.message}`)));
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

// Windows selects the file in Explorer (which exits with 1 even when it worked, so its code is
// ignored; it wants /select,"C:\path with spaces" quoted by hand); macOS reveals it in Finder;
// elsewhere xdg-open opens its folder.
export function revealFile(file: string, platform: NodeJS.Platform = process.platform): Promise<void> {
  if (platform === "win32") {
    return new Promise((resolve) => {
      execFile("explorer.exe", [`/select,"${file}"`], { windowsVerbatimArguments: true }, () => resolve());
    });
  }
  if (platform === "darwin") return launch("open", ["-R", file]);
  return launch("xdg-open", [path.dirname(file)]);
}
