import { getStore } from "@/server/projects";
import { errorResponse, json, readJson } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await readJson(req)) ?? {};
    const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : undefined);
    return json(await getStore().duplicate(id, { bride: text(body.bride), groom: text(body.groom) }), 201);
  } catch (e) {
    return errorResponse(e);
  }
}
