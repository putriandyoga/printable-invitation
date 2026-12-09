import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "../server/http.js";

const themesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "themes");
let srv, base, port, dataDir;
const J = { "Content-Type": "application/json" };
const post = (p, body, headers = {}) => fetch(base + p, { method: "POST", headers: { ...J, ...headers }, body: JSON.stringify(body) });
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

function rawGet(p, headers) {
  return new Promise((resolve, reject) => {
    http.get({ host: "127.0.0.1", port, path: p, headers }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode));
    }).on("error", reject);
  });
}

before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-api-"));
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {} });
  base = srv.url.replace(/\/$/, "");
  port = srv.server.address().port;
});
after(async () => {
  await srv.close();
  await fs.rm(dataDir, { recursive: true, force: true });
});

test("listens on 127.0.0.1 only", () => {
  assert.equal(srv.server.address().address, "127.0.0.1");
});

test("create, list, read, update projects", async () => {
  const r = await post("/api/projects", { themeId: "mini", lang: "en", bride: "Putri", groom: "Yoga" });
  assert.equal(r.status, 201);
  const p = await r.json();
  assert.equal(p.id, "putri-yoga");
  const list = await (await fetch(base + "/api/projects")).json();
  assert.ok(list.some((x) => x.id === "putri-yoga"));
  p.rsvpBy = "2027-01-03";
  const put = await fetch(base + "/api/projects/putri-yoga", { method: "PUT", headers: J, body: JSON.stringify(p) });
  assert.equal(put.status, 200);
  assert.equal((await (await fetch(base + "/api/projects/putri-yoga")).json()).rsvpBy, "2027-01-03");
});

test("unknown theme is 400; PUT with other id is 400; unknown project 404", async () => {
  const r = await post("/api/projects", { themeId: "nope", bride: "A", groom: "B" });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: "Unknown theme nope" });
  const p = await (await fetch(base + "/api/projects/putri-yoga")).json();
  const put = await fetch(base + "/api/projects/putri-yoga", { method: "PUT", headers: J, body: JSON.stringify({ ...p, id: "other" }) });
  assert.equal(put.status, 400);
  assert.equal((await fetch(base + "/api/projects/ghost")).status, 404);
});

test("themes and system", async () => {
  const themes = await (await fetch(base + "/api/themes")).json();
  assert.ok(themes.find((t) => t.id === "mini").pieces.some((x) => x.id === "card"));
  assert.ok(!themes.some((t) => t.id === "broken"));
  const sys = await (await fetch(base + "/api/system")).json();
  assert.deepEqual(sys, { ghostscript: null, dataDir });
});

test("duplicate and archive", async () => {
  const r = await post("/api/projects/putri-yoga/duplicate", { bride: "Sari", groom: "Yoga" });
  assert.equal(r.status, 201);
  assert.equal((await r.json()).id, "sari-yoga");
  const a = await post("/api/projects/sari-yoga/archive", { archived: true });
  assert.equal((await a.json()).archived, true);
});

test("photo upload stores the file, records it, and serves it", async () => {
  const r = await fetch(base + "/api/projects/putri-yoga/photos?name=a.jpg", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: JPEG });
  assert.equal(r.status, 201);
  const { file } = await r.json();
  assert.equal(file, "a.jpg");
  assert.ok((await (await fetch(base + "/api/projects/putri-yoga")).json()).photos.includes("a.jpg"));
  const img = await fetch(base + "/files/putri-yoga/photos/a.jpg");
  assert.equal(img.headers.get("content-type"), "image/jpeg");
  assert.deepEqual(Buffer.from(await img.arrayBuffer()), JPEG);
  const bad = await fetch(base + "/api/projects/putri-yoga/photos?name=b.jpg", { method: "POST", body: Buffer.from("hello") });
  assert.equal(bad.status, 400);
  assert.equal((await fetch(base + "/files/putri-yoga/photos/..%2Fproject.json")).status, 404);
});

test("oversized photo is 413", async () => {
  const big = Buffer.alloc(27 * 1024 * 1024, 1);
  let status;
  try {
    status = (await fetch(base + "/api/projects/putri-yoga/photos?name=big.jpg", { method: "POST", body: big })).status;
  } catch {
    status = 413; // connection cut after the limit; acceptable
  }
  assert.equal(status, 413);
});

test("guards: host, origin, content type", async () => {
  assert.equal(await rawGet("/api/projects", { Host: "evil.example" }), 403);
  assert.equal(await rawGet("/api/projects", { Host: `localhost:${port}` }), 200);
  assert.equal((await post("/api/projects", { themeId: "mini", bride: "E", groom: "F" }, { Origin: "https://evil.example" })).status, 403);
  assert.equal((await post("/api/projects", { themeId: "mini", bride: "E", groom: "F" }, { Origin: `http://127.0.0.1:${port}` })).status, 201);
  const form = await fetch(base + "/api/projects", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}" });
  assert.equal(form.status, 415);
});

test("static files and path escapes", async () => {
  const root = await fetch(base + "/", { redirect: "manual" });
  assert.equal(root.status, 302);
  assert.equal(root.headers.get("location"), "/web/index.html");
  const page = await fetch(base + "/web/index.html");
  assert.match(page.headers.get("content-type"), /text\/html/);
  assert.equal(page.headers.get("cache-control"), "no-store");
  assert.equal((await fetch(base + "/shared/project.js")).status, 200);
  assert.equal((await fetch(base + "/themes/mini/theme.json")).status, 200);
  assert.equal(await rawGet("/themes/../server/api.js"), 404);
  assert.equal((await fetch(base + "/themes/%2e%2e/server/api.js")).status, 404);
  assert.equal((await fetch(base + "/server/api.js")).status, 404);
});

test("broken project.json is 422 and the server keeps serving", async () => {
  await fs.mkdir(path.join(dataDir, "projects", "broken-one"), { recursive: true });
  await fs.writeFile(path.join(dataDir, "projects", "broken-one", "project.json"), "{ nope");
  const r = await fetch(base + "/api/projects/broken-one");
  assert.equal(r.status, 422);
  assert.match((await r.json()).error, /^project\.json for broken-one can't be read: /);
  assert.equal((await fetch(base + "/api/projects")).status, 200);
});
