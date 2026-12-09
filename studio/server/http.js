import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApi } from "./api.js";

const studioDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const PHOTO_EXT = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2",
};

export function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin" });
  res.end(body);
}

async function sendFile(res, file) {
  let data;
  try {
    const st = await fs.stat(file);
    if (!st.isFile()) return false;
    data = await fs.readFile(file);
  } catch {
    return false;
  }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin" });
  res.end(data);
  return true;
}

// Resolve rel inside root; null when it would escape.
function inside(root, rel) {
  const base = path.resolve(root);
  const full = path.resolve(base, rel);
  return full.startsWith(base + path.sep) ? full : null;
}

export async function startServer({ port = 4173, dataDir, themesDir, openBrowser = false, onThemeErrors, ghostscript, reveal } = {}) {
  const api = await createApi({ dataDir, themesDir, ghostscript, reveal, baseUrl: () => `http://127.0.0.1:${actualPort}` });
  for (const e of api.themeErrors) (onThemeErrors || ((m) => console.error(m)))(e);
  let actualPort = port;

  const handler = async (req, res) => {
    try {
      const allowedHosts = [`127.0.0.1:${actualPort}`, `localhost:${actualPort}`];
      if (!allowedHosts.includes(req.headers.host || "")) return sendJson(res, 403, { error: "Forbidden" });
      const method = req.method;
      if (method !== "GET" && method !== "HEAD") {
        const origin = req.headers.origin;
        if (origin !== undefined && !allowedHosts.some((h) => origin === `http://${h}`)) return sendJson(res, 403, { error: "Forbidden" });
      }
      const url = new URL(req.url, `http://127.0.0.1:${actualPort}`);
      const p = url.pathname;
      if (p.startsWith("/api/")) return await api.handle(req, res, url);
      if (method !== "GET" && method !== "HEAD") return sendJson(res, 405, { error: "Method not allowed" });
      if (p === "/") {
        res.writeHead(302, { Location: "/web/index.html", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        return res.end();
      }
      let file = null;
      let rel;
      try {
        rel = decodeURIComponent(p);
      } catch {
        return sendJson(res, 404, { error: "Not found" });
      }
      if (rel.includes("\0")) return sendJson(res, 404, { error: "Not found" });
      const roots = { "/web/": path.join(studioDir, "web"), "/shared/": path.join(studioDir, "shared"), "/themes/": themesDir };
      for (const [prefix, root] of Object.entries(roots)) {
        if (rel.startsWith(prefix)) file = inside(root, rel.slice(prefix.length));
      }
      const m = /^\/files\/([^/]+)\/photos\/([^/]+)$/.exec(rel);
      if (m && PHOTO_EXT.has(path.extname(m[2]).toLowerCase())) file = api.photoFile(m[1], m[2]);
      if (file && (await sendFile(res, file))) return;
      return sendJson(res, 404, { error: "Not found" });
    } catch (e) {
      if (!res.headersSent) sendJson(res, 500, { error: `Something went wrong: ${e.message}` });
      else res.end();
    }
  };

  const server = http.createServer(handler);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  actualPort = server.address().port;
  const url = `http://127.0.0.1:${actualPort}/`;
  const close = async () => {
    await api.close();
    await new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  };
  return { url, close, server };
}
