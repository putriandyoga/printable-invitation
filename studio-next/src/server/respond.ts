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

/** The largest JSON body a route reads (a whole project is far smaller). */
export const MAX_JSON = 5 * 1024 * 1024;

/**
 * A request's body, read as it arrives and given up as soon as it passes `max` bytes (a stated
 * Content-Length over it is refused before reading). Throws a "too_large" ProjectError with
 * `message`, which the routes answer with 413, and an "invalid" one (400) for a body shorter or
 * longer than its Content-Length.
 */
export async function readBody(req: Request, max: number, message: string): Promise<Buffer> {
  const declared = Number(req.headers.get("content-length"));
  if (declared > max) throw new ProjectError(message, "too_large");
  if (!req.body) return Buffer.alloc(0);
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      throw new ProjectError(message, "too_large");
    }
    parts.push(value);
  }
  // a body cut off on the way (the proxy's buffer, a dropped connection) is never taken as whole
  if (declared > 0 && size !== declared) throw new ProjectError(`The upload arrived incomplete (${size} of ${declared} bytes). Try again.`, "invalid");
  return Buffer.concat(parts);
}

// The body as a JSON object, or null when it is not one. Over MAX_JSON it throws (413).
export async function readJson(req: Request): Promise<Record<string, any> | null> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const bytes = await readBody(req, MAX_JSON, "That request is larger than 5 MB");
  try {
    const body = JSON.parse(bytes.toString("utf8"));
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}
