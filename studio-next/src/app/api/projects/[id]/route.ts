import { ProjectError } from "@/engine/project.js";
import { getStore } from "@/server/projects";
import { errorResponse, fail, json, readJson } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    return json(await getStore().get((await params).id));
  } catch (e) {
    return errorResponse(e);
  }
}

// The body is the whole project, with the updatedAt the editor last loaded; `removedPhotos`
// lists photos the editor has deleted so a stale list can't bring them back.
export async function PUT(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const body = await readJson(req);
    if (!body) return fail("Send the project as JSON", "invalid");
    if (body.id !== id) throw new ProjectError("The project id in the body doesn't match the address");
    const { removedPhotos, ...project } = body;
    const removed = Array.isArray(removedPhotos) ? removedPhotos.filter((f): f is string => typeof f === "string") : [];
    return json(await getStore().save(project, { removedPhotos: removed }));
  } catch (e) {
    return errorResponse(e);
  }
}

// DELETE archives; nothing is ever removed from disk.
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    return json(await getStore().archive((await params).id, true));
  } catch (e) {
    return errorResponse(e);
  }
}
