import { ProjectError } from "@/engine/project.js";
import { MAX_UPLOAD, readUpload } from "@/server/archive";
import { getStore } from "@/server/projects";
import { errorResponse, json, readBody } from "@/server/respond";
import { getTheme } from "@/themes/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The raw bytes of a project .json or a .zip (project.json plus photos/) in the body. The couple
// is added as a new one with a fresh id; nothing existing is touched. 201 {project, missingPhotos}.
export async function POST(req: Request) {
  try {
    const bytes = await readBody(req, MAX_UPLOAD, "That file is larger than 200 MB");
    if (!bytes.length) throw new ProjectError("That file is empty.");
    const { project, photos } = readUpload(bytes);
    const themeId = (project as { themeId?: unknown } | null)?.themeId;
    if (typeof themeId === "string" && themeId && !getTheme(themeId)) {
      throw new ProjectError(`This couple uses the theme "${themeId.slice(0, 60)}", which this studio does not have.`);
    }
    const out = await getStore().importProject(project, photos);
    return json(out, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
