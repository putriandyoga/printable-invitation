import { getStore } from "@/server/projects";
import { errorResponse, json } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Brings an archived couple back into the list.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    return json(await getStore().archive((await params).id, false));
  } catch (e) {
    return errorResponse(e);
  }
}
