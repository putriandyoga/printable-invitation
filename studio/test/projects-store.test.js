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

test("duplicate copies only the order setup, never personal data", async () => {
  const p = await mk();
  p.lang = "id";
  p.couple.bride = { short: "Putri", full: "Putri Ayu", title: "S.Pd", father: "Bpk. A", mother: "Ibu B", relation: "first daughter", nickname: "Putri kecil", nicknamePrefix: "biasa disapa", instagram: "@putri" };
  p.families = ["Keluarga Besar X", "Keluarga Y"];
  p.couple.groom.full = "Yoga Pratama";
  p.events[0] = { ...p.events[0], date: "2027-01-17", start: "07.30", end: "09.00", venue: "Home", address: "Jl. A", mapUrl: "https://maps.example/x", qr: "a.jpg", map: "m.jpg" };
  p.events[1] = { ...p.events[1], date: "2027-01-17", venue: "Hall", address: "Jl. B", qr: "a.jpg", map: "m.jpg" };
  p.rsvpBy = "2027-01-03";
  p.texts = { menu: [["To begin", "Soto"]], schedule: [["08.00", "Arrive", ""]], loveStory: ["We met"], quote: ["Ours"], venueMap: ["Jl. A"] };
  p.pieces = { x: { inOrder: true, paper: "f4", options: { counts: { a: 2 } } } };
  await store.save(p);
  await store.addPhoto(p.id, "a.jpg", jpeg);
  await store.appendPhoto(p.id, "a.jpg");
  const d = await store.duplicate(p.id, { bride: "Ayu", groom: "Bagus" });
  assert.notEqual(d.id, p.id);
  assert.equal(d.themeId, "sunflower");
  assert.equal(d.lang, "id");
  assert.deepEqual(d.pieces, { x: { inOrder: false, paper: "f4", options: { counts: { a: 2 } } } });
  assert.deepEqual(d.texts, { menu: [["To begin", "Soto"]], schedule: [["08.00", "Arrive", ""]] });
  assert.deepEqual(d.couple, { bride: { short: "Ayu", full: "", title: "", father: "", mother: "", relation: "", nickname: "", nicknamePrefix: "", instagram: "" }, groom: { short: "Bagus", full: "", title: "", father: "", mother: "", relation: "", nickname: "", nicknamePrefix: "", instagram: "" } });
  assert.deepEqual(d.families, []);
  assert.deepEqual(d.events.map((e) => e.map), ["", ""]);
  assert.deepEqual(d.events.map((e) => [e.type, e.start, e.end, e.date, e.venue, e.address, e.mapUrl, e.qr]), [["akad", "07.30", "09.00", "", "", "", "", ""], ["resepsi", "08.00", "", "", "", "", "", ""]]);
  assert.equal(d.rsvpBy, "");
  assert.deepEqual(d.photos, []);
  assert.equal(d.archived, false);
  await assert.rejects(fs.access(store.photoPath(d.id, "a.jpg")));
  assert.deepEqual(await store.read(d.id), d);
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

test("broken project.json is listed with its reason, not hidden", async () => {
  await mk();
  await mk("A", "B");
  await fs.writeFile(path.join(dir, "projects", "putri-yoga", "project.json"), "{nope");
  await fs.mkdir(path.join(dir, "projects", "empty-one"));
  await assert.rejects(store.read("putri-yoga"), (e) => e instanceof ProjectError && e.message.startsWith("project.json for putri-yoga can't be read: "));
  const l = await store.list();
  assert.deepEqual(l.map((x) => x.id), ["a-b", "empty-one", "putri-yoga"]);
  assert.equal(l[0].error, undefined);
  assert.deepEqual(l[1], { id: "empty-one", error: "project.json is missing" });
  assert.deepEqual(l[2], { id: "putri-yoga", error: "project.json is damaged" });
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

const CONFLICT = "This couple was changed in another window. Reload to see the latest.";

test("save with a stale baseUpdatedAt is a conflict; the fresh one wins", async () => {
  const p = await mk();
  const first = await store.save({ ...p, rsvpBy: "2027-01-01" }, { baseUpdatedAt: p.updatedAt });
  assert.ok(first.updatedAt > p.updatedAt);
  await assert.rejects(store.save({ ...p, rsvpBy: "2027-02-02" }, { baseUpdatedAt: p.updatedAt }),
    (e) => e instanceof ProjectError && e.code === "conflict" && e.message === CONFLICT);
  assert.equal((await store.read(p.id)).rsvpBy, "2027-01-01");
  const again = await store.save({ ...first, rsvpBy: "2027-03-03" }, { baseUpdatedAt: first.updatedAt });
  assert.equal(again.rsvpBy, "2027-03-03");
});

test("two saves from the same base: only one lands, even in the same millisecond", async () => {
  const p = await mk();
  const res = await Promise.allSettled([1, 2].map((n) => store.save({ ...p, rsvpBy: `2027-01-0${n}` }, { baseUpdatedAt: p.updatedAt })));
  assert.deepEqual(res.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
});

test("archive and restore bump updatedAt, so a stale tab can't undo them", async () => {
  const p = await mk();
  const a = await store.archive(p.id, true);
  assert.ok(a.updatedAt > p.updatedAt);
  await assert.rejects(store.save({ ...p, archived: false }, { baseUpdatedAt: p.updatedAt }), { code: "conflict" });
  assert.equal((await store.read(p.id)).archived, true);
  const r = await store.archive(p.id, false);
  assert.ok(r.updatedAt > a.updatedAt);
  await assert.rejects(store.save(a, { baseUpdatedAt: a.updatedAt }), { code: "conflict" });
});

test("save keeps stored photos and adds new ones, stored first", async () => {
  const p = await mk();
  await store.appendPhoto(p.id, "b.jpg");
  await store.appendPhoto(p.id, "a.jpg");
  const s = await store.save({ ...p, photos: ["c.jpg", "a.jpg"] });
  assert.deepEqual(s.photos, ["b.jpg", "a.jpg", "c.jpg"]);
  assert.deepEqual((await store.read(p.id)).photos, ["b.jpg", "a.jpg", "c.jpg"]);
});

test("a photo upload doesn't make the open tab's next save a conflict", async () => {
  const p = await mk();
  await store.appendPhoto(p.id, "a.jpg");
  const s = await store.save({ ...p, rsvpBy: "2027-01-01" }, { baseUpdatedAt: p.updatedAt });
  assert.deepEqual(s.photos, ["a.jpg"]);
});

test("parallel creates of the same couple get different ids", async () => {
  const [a, b, c] = await Promise.all([mk(), mk(), mk()]);
  assert.equal(new Set([a.id, b.id, c.id]).size, 3);
  const [d1, d2] = await Promise.all([store.duplicate(a.id, { bride: "X", groom: "Y" }), store.duplicate(a.id, { bride: "X", groom: "Y" })]);
  assert.notEqual(d1.id, d2.id);
  for (const id of [a.id, b.id, c.id, d1.id, d2.id]) assert.equal((await store.read(id)).id, id);
});

function flakyRename(failures, code = "EPERM") {
  const calls = { n: 0 };
  const io = {
    ...fs,
    rename: async (from, to) => {
      calls.n++;
      if (calls.n <= failures) throw Object.assign(new Error(`${code}: operation not permitted, rename`), { code });
      return fs.rename(from, to);
    },
  };
  return { io, calls };
}

test("a rename blocked for a moment (antivirus, indexer) is retried", async () => {
  const p = await mk();
  const { io, calls } = flakyRename(3);
  const s2 = createStore(dir, { fs: io });
  const saved = await s2.save({ ...p, rsvpBy: "2027-01-01" });
  assert.equal(calls.n, 4);
  assert.equal(JSON.parse(await fs.readFile(path.join(dir, "projects", p.id, "project.json"), "utf8")).rsvpBy, "2027-01-01");
  assert.equal(saved.rsvpBy, "2027-01-01");
  const files = await fs.readdir(path.join(dir, "projects", p.id));
  assert.deepEqual(files.filter((f) => f.endsWith(".tmp")), []);
  // the previous version is kept next to it
  assert.equal(JSON.parse(await fs.readFile(path.join(dir, "projects", p.id, "project.json.bak"), "utf8")).rsvpBy, "");
});

test("a rename that stays blocked fails, leaves no tmp file and keeps the old file", async () => {
  const p = await mk();
  const { io, calls } = flakyRename(Infinity);
  const s2 = createStore(dir, { fs: io });
  const t0 = Date.now();
  await assert.rejects(s2.save({ ...p, rsvpBy: "2027-01-01" }), { code: "EPERM" });
  assert.ok(calls.n >= 8 && calls.n <= 12, `tries ${calls.n}`);
  assert.ok(Date.now() - t0 < 3000);
  const files = await fs.readdir(path.join(dir, "projects", p.id));
  assert.deepEqual(files.filter((f) => f.endsWith(".tmp")), []);
  assert.equal((await store.read(p.id)).rsvpBy, "");
});

test("other rename errors are not retried", async () => {
  const p = await mk();
  const { io, calls } = flakyRename(Infinity, "ENOSPC");
  await assert.rejects(createStore(dir, { fs: io }).save(p), { code: "ENOSPC" });
  assert.equal(calls.n, 1);
});
