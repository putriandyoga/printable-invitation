// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createStore, type Store } from "./projects";
import { makeImage, rmDir, tempDir } from "./testing";

let dir: string;
let store: Store;
let id: string;
beforeEach(async () => {
  dir = await tempDir();
  store = createStore(dir);
  id = (await store.create({ themeId: "sunflower", bride: "Putri", groom: "Yoga" })).id;
});
afterEach(() => rmDir(dir));

const photosDir = () => path.join(dir, "projects", id, "photos");

describe("addPhoto", () => {
  test("stores the original, records it as prewedding and writes a preview at most 1600 px wide", async () => {
    const big = await makeImage(3200, 2000);
    expect((await store.addPhoto(id, "a.jpg", big)).file).toBe("a.jpg");
    const p = await store.get(id);
    expect(p.photos).toEqual(["a.jpg"]);
    expect(p.photoMeta).toEqual({ "a.jpg": { role: "prewedding" } });
    expect((await fs.readFile(path.join(photosDir(), "a.jpg"))).equals(big)).toBe(true);
    const prev = await sharp(path.join(photosDir(), ".preview", "a.jpg")).metadata();
    expect(prev.width).toBe(1600);
    expect(prev.height).toBe(1000);
  });

  test("a small photo is not enlarged", async () => {
    await store.addPhoto(id, "s.png", await makeImage(300, 200, "png"));
    expect((await sharp(path.join(photosDir(), ".preview", "s.png")).metadata()).width).toBe(300);
  });

  test("the preview is upright (EXIF rotation applied)", async () => {
    const rotated = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#888" } }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    await store.addPhoto(id, "r.jpg", rotated);
    const m = await sharp(path.join(photosDir(), ".preview", "r.jpg")).metadata();
    expect([m.width, m.height]).toEqual([100, 200]);
  });

  test("a 26 MB file is too_large, nothing is stored", async () => {
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(26 * 1024 * 1024)]);
    await expect(store.addPhoto(id, "big.jpg", big)).rejects.toMatchObject({ code: "too_large", message: "Photo is larger than 25 MB" });
    expect((await store.get(id)).photos).toEqual([]);
  });

  test("gif, pdf and bytes that are not a real image are unsupported", async () => {
    await expect(store.addPhoto(id, "a.gif", Buffer.from("GIF89a....."))).rejects.toMatchObject({ code: "unsupported" });
    await expect(store.addPhoto(id, "a.jpg", Buffer.from("%PDF-1.4"))).rejects.toMatchObject({ code: "unsupported" });
    await expect(store.addPhoto(id, "fake.jpg", Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]))).rejects.toMatchObject({ code: "unsupported" });
    expect((await fs.readdir(photosDir())).filter((f) => f !== ".preview")).toEqual([]);
    expect((await store.get(id)).photos).toEqual([]);
  });

  test("a long name is shortened so every stored file, photo or event image, can be served", async () => {
    const long = `${"a".repeat(116)}.png`;
    const png = await makeImage(20, 20, "png");
    for (const opts of [{}, {}, { for: "qr" as const }, { for: "qr" as const }]) {
      const { file } = await store.addPhoto(id, long, png, opts);
      expect(file.length).toBeLessThanOrEqual(120);
      expect(file.endsWith(".png")).toBe(true);
      // photoPath is what the serving route resolves; it refuses a name it can't serve
      expect((await fs.readFile(store.photoPath(id, file))).equals(png)).toBe(true);
    }
    const names = await store.photoFiles(id);
    expect(names).toHaveLength(4);
    expect(names.filter((f) => f.startsWith("event-"))).toHaveLength(2);
    expect(names.filter((f) => /-2\.png$/.test(f))).toHaveLength(2);
  });

  test("for qr or map is stored, named event-..., but not added to photos", async () => {
    const { file } = await store.addPhoto(id, "map.png", await makeImage(50, 50, "png"), { for: "map" });
    expect(file).toBe("event-map.png");
    await fs.access(path.join(photosDir(), "event-map.png"));
    const p = await store.get(id);
    expect(p.photos).toEqual([]);
    expect(p.photoMeta).toEqual({});
  });

  test("the name is sanitised, the extension follows the real type, and names never overwrite", async () => {
    const jpg = await makeImage();
    expect((await store.addPhoto(id, "../../x.jpg", jpg)).file).toBe("x.jpg");
    expect((await store.addPhoto(id, "x.html", jpg)).file).toBe("x-2.jpg");
    expect((await store.addPhoto(id, "noext", jpg)).file).toBe("noext.jpg");
    expect((await store.addPhoto(id, "pic.jpg", await makeImage(10, 10, "png"))).file).toBe("pic.png");
    expect((await store.addPhoto(id, "NUL.jpg", jpg)).file).toBe("photo-NUL.jpg");
    expect((await store.addPhoto(id, "IMG_1.jpg", jpg)).file).toBe("IMG_1.jpg");
    expect((await store.addPhoto(id, "img_1.JPG", jpg)).file).toBe("img_1-2.JPG");
    const same = await Promise.all([1, 2, 3].map(() => store.addPhoto(id, "r.jpg", jpg)));
    expect(new Set(same.map((s) => s.file)).size).toBe(3);
  });

  test("parallel uploads keep every photo name", async () => {
    const res = await Promise.all([1, 2, 3, 4, 5].map((i) => makeImage(10 + i, 10).then((img) => store.addPhoto(id, `p${i}.jpg`, img))));
    expect([...(await store.get(id)).photos].sort()).toEqual(res.map((r) => r.file).sort());
  });

  test("an upload doesn't make the open tab's next save a conflict", async () => {
    const p = await store.get(id);
    await store.addPhoto(id, "a.jpg", await makeImage());
    const s = await store.save({ ...p, rsvpBy: "2027-01-01" });
    expect(s.photos).toEqual(["a.jpg"]);
    expect(s.photoMeta).toEqual({ "a.jpg": { role: "prewedding" } });
  });
});

describe("removing a photo (removedPhotos on save)", () => {
  test("takes the name out of photos and photoMeta but leaves the file on disk", async () => {
    await store.addPhoto(id, "a.jpg", await makeImage());
    await store.addPhoto(id, "b.jpg", await makeImage());
    const p = await store.save({ ...(await store.get(id)), photos: ["b.jpg"] }, { removedPhotos: ["a.jpg"] });
    expect(p.photos).toEqual(["b.jpg"]);
    expect(Object.keys(p.photoMeta)).toEqual(["b.jpg"]);
    await fs.access(path.join(photosDir(), "a.jpg"));
  });

  test("a stale client that still lists it does not bring it back with removedPhotos", async () => {
    const stale = await store.get(id);
    await store.addPhoto(id, "a.jpg", await makeImage());
    await store.addPhoto(id, "b.jpg", await makeImage());
    const fresh = await store.get(id);
    const s = await store.save({ ...fresh, photos: ["a.jpg", "b.jpg", "c.jpg"], photoMeta: { "c.jpg": { role: "other" } } }, { removedPhotos: ["a.jpg"] });
    expect(s.photos).toEqual(["b.jpg", "c.jpg"]);
    expect(s.photoMeta).toEqual({ "b.jpg": { role: "prewedding" }, "c.jpg": { role: "other" } });
    expect(stale.photos).toEqual([]);
  });

  test("save keeps stored photos and adds new ones, stored first", async () => {
    await store.addPhoto(id, "b.jpg", await makeImage());
    await store.addPhoto(id, "a.jpg", await makeImage());
    const p = await store.get(id);
    const s = await store.save({ ...p, photos: ["c.jpg", "a.jpg"] });
    expect(s.photos).toEqual(["b.jpg", "a.jpg", "c.jpg"]);
  });
});

describe("photoPath", () => {
  test("rejects names that are not already safe, and bad ids", () => {
    expect(() => store.photoPath(id, "../project.json")).toThrow(/Unsafe/);
    expect(() => store.photoPath(id, ".preview")).toThrow();
    expect(() => store.photoPath("../x", "a.jpg")).toThrow(/Unknown project/);
    expect(store.photoPath(id, "a.jpg", { preview: true })).toBe(path.join(photosDir(), ".preview", "a.jpg"));
  });
});

describe("files no longer used", () => {
  const at = (f: string, folder = "photos") => path.join(dir, "projects", id, folder, f);
  const exists = (f: string, folder = "photos") => fs.access(at(f, folder)).then(() => true, () => false);
  // a file uploaded long enough ago that it can't be an upload still on its way to the project
  const aged = async (f: string, folder = "photos", ms = 60 * 60 * 1000) => {
    const t = new Date(Date.now() - ms);
    await fs.utimes(at(f, folder), t, t);
  };
  const withImages = async (images: { qr?: string; map?: string }[], extra: Record<string, unknown> = {}) => {
    const p = await store.get(id);
    return store.save({ ...p, events: p.events.map((e: Record<string, unknown>, i: number) => ({ ...e, qr: "", map: "", ...(images[i] || {}) })), ...extra });
  };
  const qr = async (name: string) => {
    const f = (await store.addPhoto(id, name, await makeImage(20, 20, "png"), { for: "qr" })).file;
    await aged(f);
    return f;
  };
  const touch = async () => store.save({ ...(await store.get(id)), rsvpBy: String(Math.random()) });

  test("a photo whose record can't be saved leaves no file behind", async () => {
    const broken = createStore(dir, { fs: { ...fs, open: () => Promise.reject(Object.assign(new Error("disk full"), { code: "ENOSPC" })) } as typeof fs });
    await expect(broken.addPhoto(id, "a.jpg", await makeImage())).rejects.toMatchObject({ code: "ENOSPC" });
    expect(await exists("a.jpg")).toBe(false);
    expect(await exists(".preview/a.jpg")).toBe(false);
  });

  test("a replaced QR goes to the couple's trash/ once project.json.bak no longer names it, never off the disk", async () => {
    const q1 = await qr("qr.png");
    await withImages([{ qr: q1 }]);
    const q2 = await qr("qr.png");
    await withImages([{ qr: q2 }]);
    // project.json.bak still has q1, so restoring it must find the file
    expect(JSON.parse(await fs.readFile(path.join(dir, "projects", id, "project.json.bak"), "utf8")).events[0].qr).toBe(q1);
    expect(await exists(q1)).toBe(true);
    await touch();
    expect(await exists(q1)).toBe(false);
    expect(await exists(q1, "trash")).toBe(true);
    expect(await exists(q2)).toBe(true);
  });

  test("a photo removed from Photos and then cleared as a QR is never moved", async () => {
    await store.addPhoto(id, "p.png", await makeImage(20, 20, "png"));
    await aged("p.png");
    await withImages([{ qr: "p.png" }]);
    await store.save({ ...(await store.get(id)), photos: [] }, { removedPhotos: ["p.png"] });
    await withImages([{}]);
    await touch();
    await touch();
    expect(await exists("p.png")).toBe(true);
    expect(await exists("p.png", "trash")).toBe(false);
  });

  test("a couple photo never takes a QR's name, even one in trash/, and is never moved after its removal", async () => {
    // the reproduced case: a QR q.png is used, cleared and trashed; a photo q.png comes later
    const q = await qr("q.png");
    await withImages([{ qr: q }]);
    await withImages([{}]);
    await touch();
    expect(await exists(q, "trash")).toBe(true);
    const photo = (await store.addPhoto(id, q, await makeImage(20, 20, "png"))).file;
    expect(photo.toLowerCase()).not.toBe(q.toLowerCase());
    expect(photo.startsWith("event-")).toBe(false);
    await aged(photo);
    await store.save({ ...(await store.get(id)), photos: [] }, { removedPhotos: [photo] });
    await touch();
    await touch();
    expect(await exists(photo)).toBe(true);
    expect(await exists(photo, "trash")).toBe(false);
  });

  test("storing a couple photo under a name drops that name from event-images.json", async () => {
    const list = path.join(dir, "projects", id, "event-images.json");
    // e.g. a list written before QR names had their own prefix
    await fs.writeFile(list, JSON.stringify([{ name: "Q.png", at: Date.now() }, { name: "other.png", at: Date.now() }]));
    expect((await store.addPhoto(id, "q.png", await makeImage(20, 20, "png"))).file).toBe("q.png");
    expect(JSON.parse(await fs.readFile(list, "utf8")).map((e: { name: string }) => e.name)).toEqual(["other.png"]);
    await aged("q.png");
    await store.save({ ...(await store.get(id)), photos: [] }, { removedPhotos: ["q.png"] });
    await touch();
    await touch();
    expect(await exists("q.png")).toBe(true);
  });

  test("a photo whose name differs from a listed QR only in letter case is never moved", async () => {
    await store.addPhoto(id, "img.png", await makeImage(20, 20, "png"));
    await aged("img.png");
    // listed after the photo was written, as a case-blind disk (Windows, macOS) could leave it
    await fs.writeFile(path.join(dir, "projects", id, "event-images.json"), JSON.stringify([{ name: "IMG.png", at: Date.now() }, { name: "img.png", at: Date.now() }]));
    await touch();
    await touch();
    expect(await exists("img.png")).toBe(true);
    expect(await fs.readdir(path.join(dir, "projects", id, "trash")).catch(() => [])).toEqual([]);
  });

  test("a file written after its event-images.json entry is never moved", async () => {
    const q = await qr("qr.png");
    await withImages([{ qr: q }]);
    await withImages([{}]);
    // another file now has the name (written later than the entry, older than 10 minutes)
    const list = path.join(dir, "projects", id, "event-images.json");
    await fs.writeFile(list, JSON.stringify([{ name: q, at: Date.now() - 2 * 3600 * 1000 }]));
    await touch();
    await touch();
    expect(await exists(q)).toBe(true);
  });

  test("a damaged project.json.bak doesn't turn a save that was written into a failure", async () => {
    const q = await qr("qr.png");
    await withImages([{ qr: q }]);
    const bak = path.join(dir, "projects", id, "project.json.bak");
    const broken = createStore(dir, { fs: { ...fs, copyFile: async () => { await fs.writeFile(bak, "{not json"); } } as typeof fs });
    await expect(broken.save({ ...(await broken.get(id)), rsvpBy: "2027-01-01" })).resolves.toMatchObject({ rsvpBy: "2027-01-01" });
    expect(await exists(q)).toBe(true);
  });

  test("a QR uploaded moments ago and not yet in the project is left alone", async () => {
    const fresh = (await store.addPhoto(id, "new.png", await makeImage(20, 20, "png"), { for: "qr" })).file;
    await touch();
    await touch();
    expect(await exists(fresh)).toBe(true);
  });

  test("keeps an image another event, a hidden event or a piece option still uses", async () => {
    const shared = await qr("shared.png");
    const hidden = await qr("hidden.png");
    const inPiece = await qr("piece.png");
    const p = await store.get(id);
    const pieces = { ...p.pieces, "welcome-banner": { ...(p.pieces["welcome-banner"] || {}), options: { photo: inPiece } } };
    await withImages([{ qr: shared }, { qr: shared }], { hiddenEvents: [{ id: "akad", type: "akad", qr: hidden }], pieces });
    await withImages([{}, { qr: shared }], { hiddenEvents: [{ id: "akad", type: "akad", qr: hidden }], pieces });
    await touch();
    await touch();
    for (const f of [shared, hidden, inPiece]) expect(await exists(f)).toBe(true);
  });

  test("a save that fails moves nothing", async () => {
    const q1 = await qr("qr.png");
    await withImages([{ qr: q1 }]);
    const stale = await store.get(id);
    await store.save({ ...stale, rsvpBy: "2027-01-01" });
    await expect(store.save({ ...stale, events: stale.events.map((e: Record<string, unknown>) => ({ ...e, qr: "" })) })).rejects.toMatchObject({ code: "conflict" });
    expect(await exists(q1)).toBe(true);
  });

  test("a save that sends no events moves nothing", async () => {
    const q1 = await qr("qr.png");
    await withImages([{ qr: q1 }]);
    for (let i = 0; i < 2; i++) {
      const p = await store.get(id);
      delete p.events;
      await store.save(p);
    }
    expect(await exists(q1)).toBe(true);
  });

  test("a file the project names again is brought back from trash/ when the project is read", async () => {
    const q1 = await qr("qr.png");
    await withImages([{ qr: q1 }]);
    await withImages([{}]);
    await touch();
    expect(await exists(q1, "trash")).toBe(true);
    // e.g. project.json.bak put back by hand
    const file = path.join(dir, "projects", id, "project.json");
    const p = JSON.parse(await fs.readFile(file, "utf8"));
    p.events[0].qr = q1;
    await fs.writeFile(file, JSON.stringify(p));
    expect((await store.get(id)).events[0].qr).toBe(q1);
    expect(await exists(q1)).toBe(true);
    expect(await exists(q1, "trash")).toBe(false);
  });

  test("trash/ is emptied of files unused for 30 days, and only of those", async () => {
    const old = await qr("old.png");
    const recent = await qr("recent.png");
    await withImages([{ qr: old, map: recent }]);
    await withImages([{}]);
    await touch();
    expect(await exists(old, "trash")).toBe(true);
    await aged(old, "trash", 31 * 24 * 3600 * 1000);
    await aged(recent, "trash", 29 * 24 * 3600 * 1000);
    await touch();
    expect(await exists(old, "trash")).toBe(false);
    expect(await exists(recent, "trash")).toBe(true);
  });

  test("the couple's files list and download leave trash/ out", async () => {
    const q1 = await qr("qr.png");
    await withImages([{ qr: q1 }]);
    await withImages([{}]);
    await touch();
    expect(await store.photoFiles(id)).not.toContain(q1);
  });
});

