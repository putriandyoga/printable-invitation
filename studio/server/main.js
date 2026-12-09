import path from "node:path";
import fs from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startServer } from "./http.js";

const studioDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function main() {
  const port = Number(process.env.STUDIO_PORT) || 4173;
  const dataDir = process.env.STUDIO_DATA ? path.resolve(process.env.STUDIO_DATA) : path.resolve(studioDir, "..", "studio-data");
  const themesDir = path.join(studioDir, "themes");
  fs.mkdirSync(themesDir, { recursive: true });
  const gitkeep = path.join(themesDir, ".gitkeep");
  if (!fs.existsSync(gitkeep)) fs.writeFileSync(gitkeep, "");
  const { url } = await startServer({ port, dataDir, themesDir });
  console.log(`Print studio is running at ${url}`);
  if (process.platform === "win32") spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`Could not start: ${e.message}`);
    process.exit(1);
  });
}
