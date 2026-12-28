import fs from "node:fs/promises";
import { exportFilePath, exportNameOf } from "@/server/exportFiles";
import { getStore } from "@/server/projects";
import { isLocalRequest, revealFile } from "@/server/reveal";
import { errorResponse, fail, json, readJson } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST {file: "exports/<name>"}: shows the export in the file manager. Only on the studio's own
// computer; elsewhere the Export tab offers download links.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!isLocalRequest(req)) return fail("Open folder only works on the studio's own computer. Download the file instead.", "forbidden", 403);
    const { id } = await params;
    const body = (await readJson(req)) ?? {};
    await getStore().get(id);
    const name = exportNameOf(body.file);
    if (!name) return fail("That file isn't one of this couple's exports", "invalid");
    const full = exportFilePath(id, name);
    const st = await fs.stat(full).catch(() => null);
    if (!st || !st.isFile()) return fail("That export isn't there any more", "not_found");
    await revealFile(full);
    return json({ ok: true });
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Couldn't open the folder")) return fail(e.message, "invalid");
    return errorResponse(e);
  }
}
