import { createStore } from "./projects.js";
import { loadThemes, publicTheme, pieceWarnings } from "./themes.js";
import { normalizeProject, ProjectError } from "../shared/project.js";
import { isSafeId, safeFileName } from "./paths.js";
import { sendJson } from "./http.js";
import { findGhostscript, toCmyk } from "./ghostscript.js";
import { exportPdf, closeBrowser } from "./export.js";
import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { projectDir } from "./paths.js";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Shows a file selected in Windows Explorer. Explorer exits with 1 even when it worked, so
// its exit code is ignored. Quoting by hand: Explorer wants /select,"C:\path with spaces".
function explorerReveal(file) {
  if (process.platform !== "win32") return Promise.reject(new HttpError(400, "Open folder only works on Windows"));
  return new Promise((resolve) => {
    execFile("explorer.exe", [`/select,"${file}"`], { windowsVerbatimArguments: true }, () => resolve());
  });
}

const STATUS = { not_found: 404, unreadable: 422, too_large: 413, invalid: 400, conflict: 409 };

function readBody(req, limit, tooLarge = "Request is too large") {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let over = false;
    if (Number(req.headers["content-length"]) > limit) {
      req.resume();
      return reject(new HttpError(413, tooLarge));
    }
    req.on("data", (c) => {
      if (over) return;
      size += c.length;
      if (size > limit) {
        over = true;
        chunks.length = 0;
        reject(new HttpError(413, tooLarge)); // keep draining so the response can be delivered
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => !over && resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  const type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") throw new HttpError(415, "Send JSON with Content-Type: application/json");
  const buf = await readBody(req, 1024 * 1024);
  try {
    const v = JSON.parse(buf.toString("utf8") || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("not an object");
    return v;
  } catch {
    throw new HttpError(400, "Body must be a JSON object");
  }
}

export async function createApi({ dataDir, themesDir, baseUrl, ghostscript, reveal = explorerReveal }) {
  const gs = ghostscript === undefined ? findGhostscript() : ghostscript || null;
  const store = createStore(dataDir);
  const { themes, errors } = await loadThemes(themesDir);
  const publicThemes = themes.map(publicTheme);
  const checkTheme = (id) => {
    if (!themes.some((t) => t.id === id)) throw new HttpError(400, `Unknown theme ${id}`);
  };

  const routes = [
    ["GET", /^\/api\/themes$/, async () => [200, publicThemes]],
    ["GET", /^\/api\/system$/, async () => [200, { ghostscript: gs, dataDir, platform: process.platform }]],
    ["GET", /^\/api\/projects$/, async () => [200, await store.list()]],
    ["POST", /^\/api\/projects$/, async (req) => {
      const b = await readJson(req);
      checkTheme(b.themeId);
      return [201, await store.create(b)];
    }],
    ["GET", /^\/api\/projects\/([^/]+)$/, async (req, id) => [200, await store.read(id)]],
    ["PUT", /^\/api\/projects\/([^/]+)$/, async (req, id) => {
      // The body is the project plus `baseUpdatedAt`: the updatedAt the page last loaded or saved.
      // A stale one is refused with 409 so an old tab can't overwrite newer edits. Callers that
      // leave it out (scripts, tests) save without the check.
      const { baseUpdatedAt, ...b } = await readJson(req);
      if (b.id !== undefined && b.id !== id) throw new HttpError(400, "Project id in the body doesn't match the URL");
      if (baseUpdatedAt !== undefined && typeof baseUpdatedAt !== "string") throw new HttpError(400, "baseUpdatedAt must be text");
      checkTheme(b.themeId);
      return [200, await store.save({ ...normalizeProject(b), id }, { baseUpdatedAt })];
    }],
    ["POST", /^\/api\/projects\/([^/]+)\/duplicate$/, async (req, id) => [201, await store.duplicate(id, await readJson(req))]],
    ["POST", /^\/api\/projects\/([^/]+)\/archive$/, async (req, id) => [200, await store.archive(id, !!(await readJson(req)).archived)]],
    ["POST", /^\/api\/projects\/([^/]+)\/export$/, async (req, id) => {
      const b = await readJson(req);
      const project = await store.read(id);
      const theme = themes.find((t) => t.id === project.themeId);
      const piece = theme && theme.pieces.find((p) => p.id === b.pieceId);
      if (!piece) throw new HttpError(400, `Unknown piece ${b.pieceId}`);
      // a piece with paperFor sizes its own page from its saved options
      const ownOptions = (project.pieces && project.pieces[piece.id] && project.pieces[piece.id].options) || {};
      const paper = typeof piece.paperFor === "function" ? piece.paperFor(ownOptions) : piece.papers.find((p) => p.id === b.paper);
      if (!paper || (typeof piece.paperFor === "function" && b.paper !== paper.id)) throw new HttpError(400, `${piece.name} can't be printed on paper ${b.paper}`);
      let bleed = b.bleed === true || b.bleed === 1 || b.bleed === "1";
      if (bleed && !piece.bleed) throw new HttpError(400, `${piece.name} is printed several to a sheet and has no bleed option`);
      if (piece.bleed === "own") bleed = false; // the piece's page already includes its own bleed
      const now = new Date();
      const z = (n) => String(n).padStart(2, "0");
      const stamp = `${now.getFullYear()}${z(now.getMonth() + 1)}${z(now.getDate())}-${z(now.getHours())}${z(now.getMinutes())}`;
      const stem = `${piece.id}-${paper.id}-${stamp}${bleed ? "-bleed" : ""}`;
      const dir = path.join(projectDir(dataDir, id), "exports");
      let name = `${stem}.pdf`;
      for (let n = 2; await fs.access(path.join(dir, name)).then(() => true, () => false); n++) name = `${stem}-${n}.pdf`;
      const q = new URLSearchParams({ project: id, piece: piece.id, paper: paper.id, bleed: bleed ? "1" : "0" });
      const result = await exportPdf({ url: `${baseUrl()}/web/print.html?${q}`, outFile: path.join(dir, name) });
      const files = [`exports/${name}`];
      const warnings = [...pieceWarnings(piece, project), ...result.warnings];
      if (b.cmyk === true || b.cmyk === 1 || b.cmyk === "1") {
        if (!gs) warnings.push("CMYK needs Ghostscript, which isn't installed. The RGB PDF was saved.");
        else {
          const cmykName = name.replace(/\.pdf$/, "-cmyk.pdf");
          try {
            await toCmyk(gs, path.join(dir, name), path.join(dir, cmykName));
            files.push(`exports/${cmykName}`);
          } catch (e) {
            await fs.rm(path.join(dir, cmykName), { force: true });
            warnings.push(`CMYK conversion failed: ${e.message}`);
          }
        }
      }
      return [200, { files, warnings }];
    }],
    ["POST", /^\/api\/projects\/([^/]+)\/reveal$/, async (req, id) => {
      const b = await readJson(req);
      await store.read(id);
      const dir = path.join(projectDir(dataDir, id), "exports");
      const rel = typeof b.file === "string" ? b.file : "";
      // only "exports/<name>" with a plain file name: no other folders, no way out
      const m = /^exports[\\/]([^\\/:]+)$/.exec(rel);
      if (!m || m[1] === "." || m[1] === ".." || path.isAbsolute(rel)) throw new HttpError(400, "That file isn't one of this couple's exports");
      const full = path.join(dir, m[1]);
      if (path.dirname(full) !== dir) throw new HttpError(400, "That file isn't one of this couple's exports");
      const st = await fs.stat(full).catch(() => null);
      if (!st || !st.isFile()) throw new HttpError(404, "That export isn't there any more");
      await reveal(full);
      return [200, { ok: true }];
    }],
    ["POST", /^\/api\/projects\/([^/]+)\/photos$/, async (req, id, url) => {
      const name = url.searchParams.get("name");
      if (!safeFileName(name)) throw new HttpError(400, "Photo needs a file name");
      const bytes = await readBody(req, 25 * 1024 * 1024, "Photo is larger than 25 MB");
      const file = await store.addPhoto(id, name, bytes);
      // a QR or a venue map is kept in the photos folder but is not one of the couple's photos
      if (!["qr", "map"].includes(url.searchParams.get("for"))) await store.appendPhoto(id, file);
      return [201, { file }];
    }],
  ];

  async function handle(req, res, url) {
    try {
      const pathMatch = routes.filter(([, re]) => re.test(url.pathname));
      if (!pathMatch.length) throw new HttpError(404, "Not found");
      const route = pathMatch.find(([m]) => m === req.method);
      if (!route) throw new HttpError(405, "Method not allowed");
      const m = route[1].exec(url.pathname);
      const [status, data] = await route[2](req, m[1] && decodeURIComponent(m[1]), url);
      sendJson(res, status, data);
    } catch (e) {
      if (e instanceof HttpError) return sendJson(res, e.status, { error: e.message });
      if (e instanceof ProjectError) return sendJson(res, STATUS[e.code] || 400, { error: e.message });
      sendJson(res, 500, { error: `Something went wrong: ${e.message}` });
    }
  }

  function photoFile(id, file) {
    if (!isSafeId(id) || safeFileName(file) !== file) return null;
    try {
      return store.photoPath(id, file);
    } catch {
      return null;
    }
  }

  return { handle, photoFile, themeErrors: errors, close: closeBrowser };
}
