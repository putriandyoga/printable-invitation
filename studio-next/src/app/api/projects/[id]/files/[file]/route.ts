import fs from "node:fs/promises";
import { exportFilePath } from "@/server/exportFiles";
import { getStore } from "@/server/projects";
import { errorResponse, fail } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; file: string }> };

// One exported PDF: opened in the browser, or saved with ?download=1.
export async function GET(req: Request, { params }: Ctx) {
  try {
    const { id, file } = await params;
    const full = exportFilePath(id, file);
    await getStore().get(id);
    const bytes = await fs.readFile(full).catch(() => null);
    if (!bytes) return fail("That export isn't there any more", "not_found");
    const download = new URL(req.url).searchParams.get("download") === "1";
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${file}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
