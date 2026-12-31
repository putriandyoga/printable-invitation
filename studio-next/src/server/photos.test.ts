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

  test("for qr or map is stored but not added to photos", async () => {
    const { file } = await store.addPhoto(id, "map.png", await makeImage(50, 50, "png"), { for: "map" });
    expect(file).toBe("map.png");
    await fs.access(path.join(photosDir(), "map.png"));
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
  const exists = (f: string) => fs.access(path.join(photosDir(), f)).then(() => true, () => false);
  const withImages = async (images: { qr?: string; map?: string }[], extra: Record<string, unknown> = {}) => {
    const p = await store.get(id);
    return store.save({ ...p, events: p.events.map((e: Record<string, unknown>, i: number) => ({ ...e, qr: "", map: "", ...(images[i] || {}) })), ...extra });
  };

  test("a photo whose record can't be saved leaves no file behind", async () => {
    const broken = createStore(dir, { fs: { ...fs, open: () => Promise.reject(Object.assign(new Error("disk full"), { code: "ENOSPC" })) } as typeof fs });
    await expect(broken.addPhoto(id, "a.jpg", await makeImage())).rejects.toMatchObject({ code: "ENOSPC" });
    expect(await exists("a.jpg")).toBe(false);
    expect(await exists(".preview/a.jpg")).toBe(false);
  });

  test("replacing or clearing an event's QR or map deletes the old file", async () => {
    const png = await makeImage(20, 20, "png");
    const q1 = (await store.addPhoto(id, "qr.png", png, { for: "qr" })).file;
    const m1 = (await store.addPhoto(id, "map.png", png, { for: "map" })).file;
    await withImages([{ qr: q1, map: m1 }]);
    const q2 = (await store.addPhoto(id, "qr.png", png, { for: "qr" })).file;
    expect(q2).not.toBe(q1);
    await withImages([{ qr: q2, map: m1 }]);
    expect(await exists(q1)).toBe(false);
    expect(await exists(q2)).toBe(true);
    await withImages([{ qr: q2 }]);
    expect(await exists(m1)).toBe(false);
  });

  test("keeps an image another event, a hidden event or the couple's photos still use", async () => {
    const png = await makeImage(20, 20, "png");
    const shared = (await store.addPhoto(id, "shared.png", png, { for: "qr" })).file;
    const hidden = (await store.addPhoto(id, "hidden.png", png, { for: "qr" })).file;
    await store.addPhoto(id, "a.jpg", await makeImage());
    await withImages([{ qr: shared, map: "a.jpg" }, { qr: shared }], { hiddenEvents: [{ id: "akad", type: "akad", qr: hidden }] });
    await withImages([{}, { qr: shared }], { hiddenEvents: [{ id: "akad", type: "akad", qr: hidden }] });
    expect(await exists(shared)).toBe(true);
    expect(await exists(hidden)).toBe(true);
    // an old project kept its QR among the photos: clearing the QR keeps the photo
    expect(await exists("a.jpg")).toBe(true);
  });

  test("a save that fails deletes nothing", async () => {
    const png = await makeImage(20, 20, "png");
    const q1 = (await store.addPhoto(id, "qr.png", png, { for: "qr" })).file;
    await withImages([{ qr: q1 }]);
    const stale = await store.get(id);
    await store.save({ ...stale, rsvpBy: "2027-01-01" });
    await expect(store.save({ ...stale, events: stale.events.map((e: Record<string, unknown>) => ({ ...e, qr: "" })) })).rejects.toMatchObject({ code: "conflict" });
    expect(await exists(q1)).toBe(true);
  });
});

