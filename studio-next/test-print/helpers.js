// Shared by the print suite: starts the built studio (next start) on a free port with its own
// data folder, and the old studio's request helpers (studio/test/helpers.js), ported.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defaultProject } from "../src/engine/project.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const appRoot = path.join(here, "..");
export const fixtures = path.join(here, "fixtures");
// Copies of the original HTML pages the studio reproduces (from the repository root, with the
// img/location.png they use), so the parity checks need nothing outside studio-next.
export const referenceRoot = path.join(fixtures, "reference");
// The old studio/test/fixtures images (maps and the QR) live with the engine fixtures.
export const images = path.join(appRoot, "src", "engine", "fixtures");
export const J = { "Content-Type": "application/json" };
export const VENUE = "Kediaman Keluarga Mempelai Wanita";
export const ADDRESS = "Jl. A. Yani KM 14.400, Gang 99, samping DHL Express";
export const baseOf = (s) => s.url.replace(/\/$/, "");
export const MM = 72 / 25.4;

export function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

// Starts `next start` from the existing build (bun run test:print builds once per run).
// ghostscript: undefined = look it up, false = none (GHOSTSCRIPT=none), a string = that path.
// The proxy guard allows only the port in PORT, so PORT is set to the server's port.
export async function startStudio({ ghostscript, env = {} } = {}) {
  if (!existsSync(path.join(appRoot, ".next", "BUILD_ID"))) throw new Error("No build found: run `bun run build` (or `bun run test:print`, which builds) first");
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-next-print-"));
  const port = await freePort();
  const gsEnv = ghostscript === undefined ? {} : { GHOSTSCRIPT: ghostscript === false ? "none" : ghostscript };
  const child = spawn(process.execPath, [path.join(appRoot, "node_modules", "next", "dist", "bin", "next"), "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: appRoot,
    env: { ...process.env, NODE_ENV: "production", PORT: String(port), DATA_DIR: dataDir, NEXT_TELEMETRY_DISABLED: "1", ...gsEnv, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const exited = new Promise((resolve) => child.once("exit", resolve));
  const url = `http://127.0.0.1:${port}/`;
  const deadline = Date.now() + 60000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`next start exited (${child.exitCode}):\n${log}`);
    try {
      const r = await fetch(url + "api/settings");
      if (r.ok) break;
    } catch {
      /* not listening yet */
    }
    if (Date.now() > deadline) {
      child.kill("SIGKILL");
      throw new Error(`next start didn't answer within 60 s:\n${log}`);
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return {
    url,
    port,
    dataDir,
    log: () => log,
    async close() {
      if (child.exitCode === null) {
        child.kill("SIGTERM");
        const timer = setTimeout(() => child.kill("SIGKILL"), 10000);
        await exited;
        clearTimeout(timer);
      }
      await fs.rm(dataDir, { recursive: true, force: true });
    },
  };
}

// The folder of a couple on the test server.
export const projectFolder = (srv, id) => path.join(srv.dataDir, "projects", id);

export async function makeProject(srv, themeId, withQr) {
  const base = baseOf(srv);
  const p = defaultProject({ themeId, lang: "en", bride: "Putri", groom: "Yoga" });
  p.events[0] = { ...p.events[0], date: "2027-01-17", start: "07.00", venue: VENUE, address: ADDRESS };
  p.events[1] = { ...p.events[1], date: "2027-01-17", start: "08.00", venue: VENUE, address: ADDRESS };
  p.rsvpBy = "2027-01-03";
  p.texts = { venueMap: ["Jl. A. Yani", "KM 14.400", "Gang 99", "DHL Express"] };
  let r = await fetch(base + "/api/projects", { method: "POST", headers: J, body: JSON.stringify({ themeId, lang: "en", bride: "Putri", groom: "Yoga" }) });
  const created = await r.json();
  assert.equal(r.status, 201, `creating the project failed: ${created.error}`);
  if (withQr) {
    // Copy the QR file straight into the photos folder (ruling R6): an upload would also add it
    // to the photo list, and saves never drop listed photos, so it would fill a photo frame.
    const photos = path.join(projectFolder(srv, created.id), "photos");
    await fs.mkdir(photos, { recursive: true });
    await fs.copyFile(path.join(referenceRoot, "img", "location.png"), path.join(photos, "location.png"));
    p.events[1].qr = "location.png";
  }
  r = await fetch(base + `/api/projects/${created.id}`, { method: "PUT", headers: J, body: JSON.stringify({ ...created, ...p, id: created.id, updatedAt: created.updatedAt }) });
  assert.equal(r.status, 200, `saving the project failed: ${(await r.json()).error}`);
  return created.id;
}

// The old studio's export body was {pieceId, paper, bleed, cmyk}; the new route takes
// {pieces, paper, bleed, cmyk}. A body with pieceId is sent as pieces: [pieceId].
export function exportReq(srv, id, body) {
  const { pieceId, ...rest } = body;
  const sent = pieceId === undefined ? rest : { pieces: [pieceId], ...rest };
  return fetch(baseOf(srv) + `/api/projects/${id}/export`, { method: "POST", headers: J, body: JSON.stringify(sent) });
}

// Reads a project, applies change(p) and saves it (with the updatedAt it read).
export async function updateProject(srv, id, change) {
  const base = baseOf(srv);
  const p = await (await fetch(base + `/api/projects/${id}`)).json();
  const next = change(p) || p;
  const r = await fetch(base + `/api/projects/${id}`, { method: "PUT", headers: J, body: JSON.stringify(next) });
  const body = await r.json();
  assert.equal(r.status, 200, `saving the project failed: ${body.error}`);
  return body;
}

// The print view of a piece in a Playwright page, once it is ready (or failed).
export async function openPrint(browser, srv, id, piece, { paper, bleed = false, viewport } = {}) {
  const page = await browser.newPage(viewport ? { viewport } : {});
  const q = new URLSearchParams({ ...(paper ? { paper } : {}), bleed: bleed ? "1" : "0" });
  await page.goto(`${baseOf(srv)}/print/${id}/${piece}?${q}`);
  await page.waitForFunction(() => window.__printReady || typeof window.__printError === "string", null, { timeout: 60000 });
  return page;
}
