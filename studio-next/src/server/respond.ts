import { ProjectError } from "../engine/project.js";

const STATUS: Record<string, number> = {
  invalid: 400, not_found: 404, conflict: 409, too_large: 413, unsupported: 415, unreadable: 422,
};

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: HEADERS });

export const fail = (message: string, code: string, status = STATUS[code] ?? 400) => json({ error: message, code }, status);

// ProjectError -> {error, code} with its HTTP status; anything else is a plain 500.
export function errorResponse(e: unknown) {
  if (e instanceof ProjectError) return fail(e.message, e.code);
  console.error(e);
  return fail("Something went wrong on the server.", "server_error", 500);
}

export async function readJson(req: Request): Promise<Record<string, any> | null> { // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}
