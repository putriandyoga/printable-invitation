// A tiny static server for the in-browser engine tests (ported from the old suite, which imported
// the piece modules straight from its own server). The engine and the pieces are plain ES modules
// with relative imports, so the browser loads them as they are:
//   /src/...      studio-next/src (the .js engine and theme modules)
//   /themes/...   studio-next/public/themes (fonts.css and the font files)
//   /fixtures/... test-print/fixtures (the mini fixture theme)
//   /             an empty page
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { appRoot, fixtures } from "./helpers.js";

const ROOTS = {
  src: path.join(appRoot, "src"),
  themes: path.join(appRoot, "public", "themes"),
  fixtures,
};
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".txt": "text/plain" };

export async function startStatic() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>engine</title></head><body></body></html>');
    }
    const [, top, ...rest] = decodeURIComponent(url.pathname).split("/");
    const root = ROOTS[top];
    const file = root && path.resolve(root, ...rest);
    if (!file || !file.startsWith(root + path.sep)) {
      res.writeHead(404);
      return res.end();
    }
    try {
      const body = await fs.readFile(file);
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, close: () => new Promise((resolve) => server.close(resolve)) };
}

// Opens the empty page, links the Sunflower fonts and loads every face, as the old tests did.
export async function enginePage(browser, base) {
  const page = await browser.newPage();
  await page.goto(base + "/");
  await page.evaluate(async () => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/themes/sunflower/fonts.css";
    document.head.appendChild(link);
    await new Promise((r) => (link.onload = r));
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  });
  return page;
}
