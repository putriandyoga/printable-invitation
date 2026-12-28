import type { NextRequest } from "next/server";

/**
 * Reject data changes sent from another site. Browsers add Sec-Fetch-Site (or at least Origin)
 * to such requests; GET and HEAD never change data, so they pass here (the Host check still applies).
 */
export function isCrossSite(req: NextRequest | Request): boolean {
  if (req.method === "GET" || req.method === "HEAD") return false;

  const site = req.headers.get("sec-fetch-site");
  if (site) return site !== "same-origin" && site !== "none";

  // Without https some browsers send no Sec-Fetch-Site; fall back to comparing Origin with Host.
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}
