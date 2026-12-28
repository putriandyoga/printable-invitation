import { config } from "@/server/config";
import { ghostscriptPath } from "@/server/ghostscript";
import { isLocalRequest } from "@/server/reveal";
import { json } from "@/server/respond";
import pkg from "../../../../package.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// What the Settings page shows: the data folder, Ghostscript and the app version.
// canOpenFolder: "Open folder" works only on the studio's own computer.
export async function GET(req: Request) {
  const gs = ghostscriptPath();
  return json({
    dataDir: config.dataDir,
    ghostscript: { found: !!gs, path: gs },
    version: pkg.version,
    platform: process.platform,
    canOpenFolder: isLocalRequest(req),
  });
}
