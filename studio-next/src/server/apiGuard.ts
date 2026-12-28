import { isCrossSite } from "./isCrossSite";

type Env = Record<string, string | undefined>;

const forbidden = (error: string) =>
  Response.json({ error, code: "forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });

// localhost, 127.0.0.1 and [::1] on this app's port, plus ALLOWED_HOSTS (comma separated) for later hosting.
export function allowedHosts(env: Env = process.env): Set<string> {
  const port = env.PORT || "3000";
  const hosts = [`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`];
  for (const h of (env.ALLOWED_HOSTS || "").split(",")) if (h.trim()) hosts.push(h.trim().toLowerCase());
  return new Set(hosts);
}

/**
 * The /api guard: returns a 403 Response, or null when the request may go on.
 * - Every method: the Host header (X-Forwarded-Host too when TRUST_PROXY=1) must be allowed,
 *   which stops DNS-rebinding pages from reading couple data.
 * - Changing methods: a cross-site Origin or Sec-Fetch-Site is refused (CSRF).
 */
export function guardApi(req: Request, env: Env = process.env): Response | null {
  const allowed = allowedHosts(env);
  const host = (req.headers.get("host") || "").toLowerCase();
  const fwd = env.TRUST_PROXY === "1" ? req.headers.get("x-forwarded-host")?.toLowerCase() : null;
  if (!allowed.has(host) || (fwd && !allowed.has(fwd))) return forbidden("This address isn't allowed to use the studio.");
  if (isCrossSite(env.TRUST_PROXY === "1" ? req : stripForwarded(req))) return forbidden("Requests from another site are not allowed.");
  return null;
}

// Without TRUST_PROXY, a client-supplied X-Forwarded-Host must not influence the Origin check.
function stripForwarded(req: Request): Request {
  if (!req.headers.has("x-forwarded-host")) return req;
  const headers = new Headers(req.headers);
  headers.delete("x-forwarded-host");
  return new Request(req.url, { method: req.method, headers });
}
