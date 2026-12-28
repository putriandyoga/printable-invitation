import fs from "node:fs/promises";
import { getStore } from "@/server/projects";
import { mimeFor } from "@/server/photos";
import { errorResponse, fail, json } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; file: string }> };

// ?size=preview serves the 1600 px copy, falling back to the original if it was never made.
export async function GET(req: Request, { params }: Ctx) {
  try {
    const { id, file } = await params;
    const store = getStore();
    await store.get(id);
    const wantPreview = new URL(req.url).searchParams.get("size") === "preview";
    let bytes: Buffer | null = null;
    if (wantPreview) bytes = await fs.readFile(store.photoPath(id, file, { preview: true })).catch(() => null);
    bytes ??= await fs.readFile(store.photoPath(id, file)).catch(() => null);
    if (!bytes) return fail("Photo not found", "not_found");
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": mimeFor(file), "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}

// Takes the photo out of the project; the file stays on disk.
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id, file } = await params;
    const store = getStore();
    store.photoPath(id, file); // rejects unsafe names
    return json(await store.removePhoto(id, file));
  } catch (e) {
    return errorResponse(e);
  }
}
