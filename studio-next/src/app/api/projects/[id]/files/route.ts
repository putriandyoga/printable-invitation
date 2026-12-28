import { listExports } from "@/server/exportFiles";
import { getStore } from "@/server/projects";
import { errorResponse, json } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The couple's exported PDFs, newest first.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await getStore().get(id);
    return json({ files: await listExports(id) });
  } catch (e) {
    return errorResponse(e);
  }
}
