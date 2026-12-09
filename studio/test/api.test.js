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
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {}, ghostscript: false });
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
  assert.deepEqual(sys, { ghostscript: null, dataDir, platform: process.platform });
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

test("oversized photo is 413 with a message", async () => {
  const big = Buffer.concat([JPEG, Buffer.alloc(27 * 1024 * 1024, 1)]);
  const r = await fetch(base + "/api/projects/putri-yoga/photos?name=big.jpg", { method: "POST", body: big });
  assert.equal(r.status, 413);
  assert.deepEqual(await r.json(), { error: "Photo is larger than 25 MB" });
  assert.equal((await fetch(base + "/api/projects")).status, 200);
});

test("streamed oversize without Content-Length is also 413 with the message", async () => {
  const status = await new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: "/api/projects/putri-yoga/photos?name=s.jpg", method: "POST", headers: { "Transfer-Encoding": "chunked" } }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve([res.statusCode, body]));
    });
    req.on("error", reject);
    const chunk = Buffer.alloc(1024 * 1024, 1);
    for (let i = 0; i < 27; i++) req.write(chunk);
    req.end();
  });
  assert.equal(status[0], 413);
  assert.equal(JSON.parse(status[1]).error, "Photo is larger than 25 MB");
});

test("photo extension follows the sniffed type; html is never served", async () => {
  const evil = Buffer.concat([JPEG, Buffer.from("<html><script>alert(1)</script>")]);
  const r = await fetch(base + "/api/projects/putri-yoga/photos?name=x.html", { method: "POST", headers: { "Content-Type": "text/html" }, body: evil });
  assert.equal(r.status, 201);
  const { file } = await r.json();
  assert.ok(file.endsWith(".jpg"), file);
  const got = await fetch(base + `/files/putri-yoga/photos/${file}`);
  assert.equal(got.headers.get("content-type"), "image/jpeg");
  assert.equal(got.headers.get("x-content-type-options"), "nosniff");
  assert.equal((await fetch(base + "/files/putri-yoga/photos/x.html")).status, 404);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]);
  const p = await fetch(base + "/api/projects/putri-yoga/photos?name=pic.jpg", { method: "POST", body: png });
  assert.equal((await p.json()).file, "pic.png");
  assert.equal((await fetch(base + "/api/projects")).headers.get("x-content-type-options"), "nosniff");
});

test("parallel uploads keep every photo name", async () => {
  const c = await (await post("/api/projects", { themeId: "mini", bride: "Par", groom: "Allel" })).json();
  const res = await Promise.all([1, 2, 3, 4, 5].map((i) =>
    fetch(base + `/api/projects/${c.id}/photos?name=p${i}.jpg`, { method: "POST", body: Buffer.concat([JPEG, Buffer.from(String(i))]) }).then((r) => r.json())));
  const photos = (await (await fetch(base + `/api/projects/${c.id}`)).json()).photos;
  assert.equal(new Set(photos).size, 5);
  assert.deepEqual([...photos].sort(), res.map((r) => r.file).sort());
});

test("an edit made while an upload body is still arriving is not reverted", async () => {
  const c = await (await post("/api/projects", { themeId: "mini", bride: "Slow", groom: "Body" })).json();
  const finished = new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: `/api/projects/${c.id}/photos?name=s.jpg`, method: "POST", headers: { "Content-Length": JPEG.length } }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode));
    });
    req.on("error", reject);
    req.write(JPEG.subarray(0, 3));
    setTimeout(async () => {
      c.events[0].venue = "New venue";
      const put = await fetch(base + `/api/projects/${c.id}`, { method: "PUT", headers: J, body: JSON.stringify(c) });
      assert.equal(put.status, 200);
      req.end(JPEG.subarray(3));
    }, 100);
  });
  assert.equal(await finished, 201);
  const after = await (await fetch(base + `/api/projects/${c.id}`)).json();
  assert.equal(after.events[0].venue, "New venue");
  assert.deepEqual(after.photos, ["s.jpg"]);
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

test("PUT with a stale baseUpdatedAt is 409; the response's updatedAt is the next base", async () => {
  const c = await (await post("/api/projects", { themeId: "mini", bride: "Stale", groom: "Tab" })).json();
  const put = (body) => fetch(base + `/api/projects/${c.id}`, { method: "PUT", headers: J, body: JSON.stringify(body) });
  const ok = await put({ ...c, rsvpBy: "2027-01-01", baseUpdatedAt: c.updatedAt });
  assert.equal(ok.status, 200);
  const saved = await ok.json();
  assert.equal(saved.baseUpdatedAt, undefined);
  assert.ok(saved.updatedAt > c.updatedAt);
  const stale = await put({ ...c, rsvpBy: "2027-09-09", baseUpdatedAt: c.updatedAt });
  assert.equal(stale.status, 409);
  assert.deepEqual(await stale.json(), { error: "This couple was changed in another window. Reload to see the latest." });
  assert.equal((await put({ ...saved, rsvpBy: "2027-02-02", baseUpdatedAt: saved.updatedAt })).status, 200);
  const disk = JSON.parse(await fs.readFile(path.join(dataDir, "projects", c.id, "project.json"), "utf8"));
  assert.equal(disk.rsvpBy, "2027-02-02");
  assert.equal(disk.baseUpdatedAt, undefined);
  // archiving from the couples list makes the open tab's base stale too
  const latest = await (await fetch(base + `/api/projects/${c.id}`)).json();
  await post(`/api/projects/${c.id}/archive`, { archived: true });
  assert.equal((await put({ ...latest, archived: false, baseUpdatedAt: latest.updatedAt })).status, 409);
  assert.equal((await (await fetch(base + `/api/projects/${c.id}`)).json()).archived, true);
});

test("PUT keeps stored photos and appends new names", async () => {
  const c = await (await post("/api/projects", { themeId: "mini", bride: "Photo", groom: "Union" })).json();
  await fetch(base + `/api/projects/${c.id}/photos?name=a.jpg`, { method: "POST", body: JPEG });
  const r = await fetch(base + `/api/projects/${c.id}`, { method: "PUT", headers: J, body: JSON.stringify({ ...c, photos: ["z.jpg"], baseUpdatedAt: c.updatedAt }) });
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).photos, ["a.jpg", "z.jpg"]);
});

test("the list shows an unreadable project with its reason", async () => {
  await fs.mkdir(path.join(dataDir, "projects", "listed-broken"), { recursive: true });
  await fs.writeFile(path.join(dataDir, "projects", "listed-broken", "project.json"), "{ nope");
  const list = await (await fetch(base + "/api/projects")).json();
  assert.deepEqual(list.find((x) => x.id === "listed-broken"), { id: "listed-broken", error: "project.json is damaged" });
});

test("parallel creates with the same names get different ids", async () => {
  const res = await Promise.all([1, 2].map(() => post("/api/projects", { themeId: "mini", bride: "Twin", groom: "Click" }).then((r) => r.json())));
  assert.notEqual(res[0].id, res[1].id);
});

test("JSON and files are sent with Cross-Origin-Resource-Policy: same-origin", async () => {
  assert.equal((await fetch(base + "/api/projects")).headers.get("cross-origin-resource-policy"), "same-origin");
  assert.equal((await fetch(base + "/web/index.html")).headers.get("cross-origin-resource-policy"), "same-origin");
});

test("a QR or map upload is stored and served but not added to the photos", async () => {
  const c = await (await post("/api/projects", { themeId: "mini", bride: "Qr", groom: "Map" })).json();
  for (const kind of ["qr", "map"]) {
    const r = await fetch(base + `/api/projects/${c.id}/photos?name=${kind}.jpg&for=${kind}`, { method: "POST", body: JPEG });
    assert.equal(r.status, 201);
    assert.equal((await fetch(base + `/files/${c.id}/photos/${(await r.json()).file}`)).status, 200);
  }
  assert.deepEqual((await (await fetch(base + `/api/projects/${c.id}`)).json()).photos, []);
});
