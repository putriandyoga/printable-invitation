import fs from "node:fs/promises";
import { writeZip } from "@/server/archive";
import { getStore } from "@/server/projects";
import { errorResponse } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

// GET: the couple's project.json. `?photos=1`: a zip of project.json and every file in photos/.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const store = getStore();
    const project = await store.get(id);
    if (new URL(req.url).searchParams.get("photos") !== "1") {
      const body = Buffer.from(JSON.stringify(project, null, 2));
      return new Response(new Uint8Array(body), { headers: { ...HEADERS, "Content-Type": "application/json", "Content-Length": String(body.length), "Content-Disposition": `attachment; filename="${id}.json"` } });
    }
    const files = await Promise.all(
      (await store.photoFiles(id)).map(async (name) => ({ name, bytes: await fs.readFile(store.photoPath(id, name)) })),
    );
    const zip = writeZip(project, files);
    return new Response(new Uint8Array(zip), { headers: { ...HEADERS, "Content-Type": "application/zip", "Content-Length": String(zip.length), "Content-Disposition": `attachment; filename="${id}.zip"` } });
  } catch (e) {
    return errorResponse(e);
  }
}
