import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createStore } from "../server/projects.js";
import { ProjectError } from "../shared/project.js";

let dir, store;
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-"));
  store = createStore(dir);
});
afterEach(() => fs.rm(dir, { recursive: true, force: true }));

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const mk = (b = "Putri", g = "Yoga") => store.create({ themeId: "sunflower", lang: "en", bride: b, groom: g });

test("create/read round trip, no theme rejects", async () => {
  const p = await mk();
  assert.equal(p.id, "putri-yoga");
  assert.deepEqual(await store.read("putri-yoga"), p);
  assert.equal((await mk()).id, "putri-yoga-2");
  await assert.rejects(store.create({ lang: "en", bride: "a", groom: "b" }), ProjectError);
});

test("save updates updatedAt; list newest first incl. archived", async () => {
  const a = await mk("A", "B");
  await new Promise((r) => setTimeout(r, 5));
  const b = await mk("C", "D");
  let l = await store.list();
  assert.deepEqual(l.map((x) => x.id), ["c-d", "a-b"]);
  await new Promise((r) => setTimeout(r, 5));
  const saved = await store.save(a);
  assert.ok(saved.updatedAt > a.updatedAt);
  await store.archive("a-b", true);
  l = await store.list();
  assert.equal(l[0].id, "a-b");
  assert.equal(l[0].archived, true);
  assert.equal(l[0].bride, "A");
  assert.equal(l[0].firstDate, "");
});

test("duplicate copies photos and texts", async () => {
  const p = await mk();
  p.texts = { k: "v" };
  p.pieces = { x: { inOrder: true, paper: "f4", options: {} } };
  await store.save(p);
  await store.addPhoto(p.id, "a.jpg", jpeg);
  const d = await store.duplicate(p.id, { bride: "Ayu", groom: "Bagus" });
  assert.notEqual(d.id, p.id);
  assert.deepEqual(d.texts, { k: "v" });
  assert.equal(d.pieces.x.inOrder, false);
  assert.equal(d.couple.bride.short, "Ayu");
  assert.ok((await fs.readFile(store.photoPath(d.id, "a.jpg"))).equals(jpeg));
});

test("unsafe ids rejected", async () => {
  for (const id of ["../etc", "a/b", "C:\\x"]) {
    await assert.rejects(store.read(id), (e) => e instanceof ProjectError && e.message === "Unknown project");
  }
});

test("addPhoto sanitises, limits, sniffs", async () => {
  const p = await mk();
  const f = await store.addPhoto(p.id, "../../x.jpg", jpeg);
  assert.equal(f, "x.jpg");
  assert.ok((await fs.readdir(path.join(dir, "projects", p.id, "photos"))).includes("x.jpg"));
  await assert.rejects(store.addPhoto(p.id, "big.jpg", Buffer.concat([jpeg, Buffer.alloc(25 * 1024 * 1024)])), { message: "Photo is larger than 25 MB" });
  await assert.rejects(store.addPhoto(p.id, "a.jpg", Buffer.from("%PDF-1.4")), { message: "Photo must be a JPEG, PNG or WebP image" });
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0]);
  assert.equal(await store.addPhoto(p.id, "p.png", png), "p.png");
  const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]);
  assert.equal(await store.addPhoto(p.id, "w.webp", webp), "w.webp");
});

test("broken project.json", async () => {
  await mk();
  await mk("A", "B");
  await fs.writeFile(path.join(dir, "projects", "putri-yoga", "project.json"), "{nope");
  await assert.rejects(store.read("putri-yoga"), (e) => e instanceof ProjectError && e.message.startsWith("project.json for putri-yoga can't be read: "));
  assert.deepEqual((await store.list()).map((x) => x.id), ["a-b"]);
});

test("addPhoto never overwrites: same and case-different names get -2, -3", async () => {
  const p = await mk();
  const a = Buffer.concat([jpeg, Buffer.from("a")]);
  const b = Buffer.concat([jpeg, Buffer.from("b")]);
  assert.equal(await store.addPhoto(p.id, "IMG_0001.jpg", a), "IMG_0001.jpg");
  assert.equal(await store.addPhoto(p.id, "IMG_0001.jpg", b), "IMG_0001-2.jpg");
  assert.equal(await store.addPhoto(p.id, "img_0001.JPG", jpeg), "img_0001-3.JPG");
  assert.ok((await fs.readFile(store.photoPath(p.id, "IMG_0001.jpg"))).equals(a));
  const same = await Promise.all([1, 2, 3].map(() => store.addPhoto(p.id, "r.jpg", jpeg)));
  assert.equal(new Set(same).size, 3);
});

test("20 concurrent saves resolve and leave valid JSON", async () => {
  const p = await mk();
  await Promise.all(Array.from({ length: 20 }, (_, i) => store.save({ ...p, texts: { n: String(i) } })));
  const raw = await fs.readFile(path.join(dir, "projects", p.id, "project.json"), "utf8");
  assert.equal(JSON.parse(raw).texts.n, "19");
  const files = await fs.readdir(path.join(dir, "projects", p.id));
  assert.deepEqual(files.filter((f) => f.endsWith(".tmp")), []);
});

test("Windows reserved photo names", async () => {
  const p = await mk();
  assert.equal(await store.addPhoto(p.id, "NUL.jpg", jpeg), "photo-NUL.jpg");
  assert.equal(await store.addPhoto(p.id, "a.jpg.", jpeg), "a.jpg");
});

test("addPhoto stores the sniffed extension, never html", async () => {
  const p = await mk();
  assert.equal(await store.addPhoto(p.id, "x.html", jpeg), "x.jpg");
  assert.equal(await store.addPhoto(p.id, "noext", jpeg), "noext.jpg");
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0]);
  assert.equal(await store.addPhoto(p.id, "pic.jpg", png), "pic.png");
});

test("appendPhoto adds names safely in parallel", async () => {
  const p = await mk();
  await Promise.all(["a.jpg", "b.jpg", "c.jpg"].map((n) => store.appendPhoto(p.id, n)));
  assert.deepEqual([...(await store.read(p.id)).photos].sort(), ["a.jpg", "b.jpg", "c.jpg"]);
});
