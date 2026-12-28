import { ProjectError } from "@/engine/project.js";
import { getTheme } from "@/themes/registry";
import { getStore } from "@/server/projects";
import { errorResponse, fail, json, readJson } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const archived = new URL(req.url).searchParams.get("archived") === "1";
    return json(await getStore().list({ archived }));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    if (!body) return fail("Send the couple as JSON", "invalid");
    if (typeof body.themeId !== "string" || !getTheme(body.themeId)) throw new ProjectError("Pick a theme from the gallery");
    const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 80) : "");
    const lang = body.lang === "id" ? "id" : "en";
    const p = await getStore().create({ themeId: body.themeId, bride: text(body.bride), groom: text(body.groom), lang });
    return json(p, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
