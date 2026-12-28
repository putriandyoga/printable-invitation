import { ProjectError } from "@/engine/project.js";
import { MAX_PHOTO } from "@/server/photos";
import { getStore } from "@/server/projects";
import { errorResponse, fail, json } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Raw image bytes in the body, the file name in ?name=. `?for=qr|map` stores a QR or map image
// that is not one of the couple's photos.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const q = new URL(req.url).searchParams;
    const purpose = q.get("for");
    if (purpose !== null && purpose !== "qr" && purpose !== "map") throw new ProjectError("`for` must be qr or map");
    const name = q.get("name");
    if (!name) throw new ProjectError("Photo needs a file name");
    const declared = Number(req.headers.get("content-length"));
    if (declared > MAX_PHOTO) return fail("Photo is larger than 25 MB", "too_large");
    const bytes = Buffer.from(await req.arrayBuffer());
    const { file } = await getStore().addPhoto(id, name, bytes, purpose ? { for: purpose } : {});
    return json({ file }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
