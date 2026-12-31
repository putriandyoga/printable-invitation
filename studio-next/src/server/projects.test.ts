// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { ProjectError } from "../engine/project.js";
import { createStore, keepOnDuplicate, type Store } from "./projects";
import { makeImage, rmDir, tempDir } from "./testing";

let dir: string;
let store: Store;
beforeEach(async () => {
  dir = await tempDir();
  store = createStore(dir);
});
afterEach(() => rmDir(dir));

const mk = (b = "Putri", g = "Yoga") => store.create({ themeId: "sunflower", lang: "en", bride: b, groom: g });
const projectFile = (id: string, name = "project.json") => path.join(dir, "projects", id, name);
const readFile = async (id: string, name?: string) => JSON.parse(await fs.readFile(projectFile(id, name), "utf8"));

describe("hiddenEvents", () => {
  test("the additive field survives save and get", async () => {
    const p = await mk();
    const hidden = [{ id: "akad", type: "akad", name: "Akad nikah", venue: "Masjid" }];
    const saved = await store.save({ ...p, hiddenEvents: hidden });
    expect(saved.hiddenEvents).toEqual(hidden);
    expect((await store.get(p.id)).hiddenEvents).toEqual(hidden);
  });
});

describe("create and get", () => {
  test("round-trips, ids are claimed, no theme is rejected", async () => {
    const p = await mk();
    expect(p.id).toBe("putri-yoga");
    expect(await store.get("putri-yoga")).toEqual(p);
    expect((await mk()).id).toBe("putri-yoga-2");
    await expect(store.create({ lang: "en", bride: "a", groom: "b" })).rejects.toBeInstanceOf(ProjectError);
  });

  test("parallel creates of the same couple get different ids, and so do duplicates", async () => {
    const [a, b, c] = await Promise.all([mk(), mk(), mk()]);
    expect(new Set([a.id, b.id, c.id]).size).toBe(3);
    const [d1, d2] = await Promise.all([store.duplicate(a.id, { bride: "X", groom: "Y" }), store.duplicate(a.id, { bride: "X", groom: "Y" })]);
    expect(d1.id).not.toBe(d2.id);
    for (const id of [a.id, b.id, c.id, d1.id, d2.id]) expect((await store.get(id)).id).toBe(id);
  });

  test("unsafe ids are rejected as unknown", async () => {
    for (const id of ["../etc", "a/b", "C:\\x"]) {
      await expect(store.get(id)).rejects.toMatchObject({ message: "Unknown project", code: "not_found" });
    }
  });

  test("a failed first write removes the claimed folder", async () => {
    const broken = createStore(dir, { fs: { ...fs, open: () => Promise.reject(Object.assign(new Error("disk full"), { code: "ENOSPC" })) } as typeof fs });
    await expect(broken.create({ themeId: "sunflower", bride: "A", groom: "B" })).rejects.toMatchObject({ code: "ENOSPC" });
    expect(await fs.readdir(path.join(dir, "projects"))).toEqual([]);
    expect((await store.create({ themeId: "sunflower", bride: "A", groom: "B" })).id).toBe("a-b");
  });

  test("a stored project with no themeId loads as sunflower", async () => {
    const p = await mk();
    const { themeId: _t, ...legacy } = await readFile(p.id); // eslint-disable-line @typescript-eslint/no-unused-vars
    await fs.writeFile(projectFile(p.id), JSON.stringify(legacy));
    expect((await store.get(p.id)).themeId).toBe("sunflower");
    expect(((await store.list()) as { themeId: string }[])[0].themeId).toBe("sunflower");
  });

  // the editor keeps unsaved edits per couple and checks createdAt, so a couple folder reused by
  // another couple is not offered the old one's edits: a file without it must read the same each time
  test("a stored project with no createdAt reads with the same one every time, and a save keeps it", async () => {
    const p = await mk();
    const { createdAt: _c, updatedAt: _u, ...legacy } = await readFile(p.id); // eslint-disable-line @typescript-eslint/no-unused-vars
    await fs.writeFile(projectFile(p.id), JSON.stringify(legacy));
    const first = (await store.get(p.id)).createdAt;
    await new Promise((r) => setTimeout(r, 15));
    expect((await store.get(p.id)).createdAt).toBe(first);
    const withStamp = { ...legacy, updatedAt: "2026-05-01T10:00:00.000Z" };
    await fs.writeFile(projectFile(p.id), JSON.stringify(withStamp));
    expect((await store.get(p.id)).createdAt).toBe("2026-05-01T10:00:00.000Z");
    const saved = await store.save(await store.get(p.id));
    expect(saved.createdAt).toBe("2026-05-01T10:00:00.000Z");
    expect((await readFile(p.id)).createdAt).toBe("2026-05-01T10:00:00.000Z");
  });
});

describe("save", () => {
  test("writes a .bak with the previous content and bumps updatedAt", async () => {
    const p = await mk();
    const s = await store.save({ ...p, rsvpBy: "2027-01-01" });
    expect(s.updatedAt > p.updatedAt).toBe(true);
    expect((await readFile(p.id)).rsvpBy).toBe("2027-01-01");
    expect((await readFile(p.id, "project.json.bak")).rsvpBy).toBe("");
  });

  test("an older updatedAt is a conflict and the stored copy is untouched", async () => {
    const p = await mk();
    const first = await store.save({ ...p, rsvpBy: "2027-01-01" });
    await expect(store.save({ ...p, rsvpBy: "2027-02-02" })).rejects.toMatchObject({ code: "conflict", message: "This couple was changed in another window. Reload to see the latest." });
    expect((await store.get(p.id)).rsvpBy).toBe("2027-01-01");
    expect((await store.save({ ...first, rsvpBy: "2027-03-03" })).rsvpBy).toBe("2027-03-03");
  });

  test("two saves from the same version: only one lands, even in the same millisecond", async () => {
    const p = await mk();
    const res = await Promise.allSettled([1, 2, 3].map((n) => store.save({ ...p, rsvpBy: `2027-01-0${n}` })));
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(res.filter((r) => r.status === "rejected")).toHaveLength(2);
    const files = await fs.readdir(path.join(dir, "projects", p.id));
    expect(files.filter((f) => f.endsWith(".tmp"))).toEqual([]);
    expect(await readFile(p.id)).toBeTruthy();
  });

  test("20 sequential saves leave valid JSON and no tmp files", async () => {
    let p = await mk();
    for (let i = 0; i < 20; i++) p = await store.save({ ...p, texts: { n: String(i) } });
    expect((await readFile(p.id)).texts.n).toBe("19");
    expect((await fs.readdir(path.join(dir, "projects", p.id))).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });

  test("a stored project with no updatedAt saves without a conflict", async () => {
    const p = await mk();
    const { updatedAt: _u, ...old } = await readFile(p.id); // eslint-disable-line @typescript-eslint/no-unused-vars
    await fs.writeFile(projectFile(p.id), JSON.stringify(old));
    const s = await store.save({ ...p, updatedAt: "2000-01-01T00:00:00.000Z", rsvpBy: "2027-01-01" });
    expect(s.rsvpBy).toBe("2027-01-01");
  });

  test("a save without any updatedAt is refused when the stored one has a stamp", async () => {
    const p = await mk();
    const { updatedAt: _u, ...noStamp } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
    await expect(store.save(noStamp)).rejects.toMatchObject({ code: "invalid" });
  });

  test("archive and restore bump updatedAt, so a stale tab can't undo them", async () => {
    const p = await mk();
    const a = await store.archive(p.id, true);
    expect(a.updatedAt > p.updatedAt).toBe(true);
    await expect(store.save({ ...p, archived: false })).rejects.toMatchObject({ code: "conflict" });
    expect((await store.get(p.id)).archived).toBe(true);
    const r = await store.archive(p.id, false);
    await expect(store.save(a)).rejects.toMatchObject({ code: "conflict" });
    expect(r.archived).toBe(false);
  });

  test("a photo's role set in the editor is saved; a photo it doesn't know keeps the stored role", async () => {
    const p = await mk();
    const { file: a } = await store.addPhoto(p.id, "a.jpg", await makeImage());
    const { file: b } = await store.addPhoto(p.id, "b.jpg", await makeImage());
    const s = await store.save({ ...p, photos: [a], photoMeta: { [a]: { role: "other" } } });
    expect(s.photoMeta).toEqual({ [a]: { role: "other" }, [b]: { role: "prewedding" } });
    const t = await store.save({ ...s, photoMeta: { [a]: { role: "bogus" }, [b]: { role: "other" } } });
    expect(t.photoMeta).toEqual({ [a]: { role: "other" }, [b]: { role: "other" } });
  });

  test("a save from an unknown or unsafe id is not_found", async () => {
    const p = await mk();
    await expect(store.save({ ...p, id: "nope" })).rejects.toMatchObject({ code: "not_found" });
    await expect(store.save({ ...p, id: "../x" })).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("list", () => {
  test("newest first, archived hidden unless asked, summary shape", async () => {
    const a = await mk("A", "B");
    await new Promise((r) => setTimeout(r, 5));
    await mk("C", "D");
    expect((await store.list()).map((x) => x.id)).toEqual(["c-d", "a-b"]);
    await new Promise((r) => setTimeout(r, 5));
    await store.archive(a.id, true);
    expect((await store.list()).map((x) => x.id)).toEqual(["c-d"]);
    const all = await store.list({ archived: true });
    expect(all[0]).toMatchObject({ id: "a-b", archived: true, bride: "A", groom: "B", date: "", themeId: "sunflower" });
    expect(all[0]).not.toHaveProperty("cover");
  });

  test("an unreadable project is listed with its reason, not hidden", async () => {
    await mk();
    await mk("A", "B");
    await fs.writeFile(projectFile("putri-yoga"), "{nope");
    await fs.mkdir(path.join(dir, "projects", "empty-one"));
    await expect(store.get("putri-yoga")).rejects.toMatchObject({ code: "unreadable" });
    const l = await store.list();
    expect(l.map((x) => x.id)).toEqual(["a-b", "empty-one", "putri-yoga"]);
    expect(l[1]).toEqual({ id: "empty-one", error: "project.json is missing" });
    expect(l[2]).toEqual({ id: "putri-yoga", error: "project.json is damaged" });
  });

  test("cover is the first couple photo", async () => {
    const p = await mk();
    await store.addPhoto(p.id, "a.jpg", await makeImage());
    expect(((await store.list())[0] as { cover: string }).cover).toBe("a.jpg");
  });
});

describe("duplicate", () => {
  test("copies the order setup, never personal data", async () => {
    const p = await mk();
    const full = { short: "Putri", full: "Putri Ayu", title: "S.Pd", father: "Bpk. A", mother: "Ibu B", relation: "first daughter", nickname: "Putri kecil", nicknamePrefix: "biasa disapa", instagram: "@putri" };
    const s = await store.save({
      ...p,
      lang: "id",
      couple: { bride: full, groom: { ...p.couple.groom, full: "Yoga Pratama" } },
      families: ["Keluarga Besar X"],
      religious: { bismillah: true, islamic: true },
      rsvpBy: "2027-01-03",
      events: [
        { ...p.events[0], date: "2027-01-17", start: "07.30", end: "09.00", venue: "Home", address: "Jl. A", mapUrl: "https://maps.example/x", qr: "a.jpg", map: "m.jpg" },
        { ...p.events[1], date: "2027-01-17", venue: "Hall", address: "Jl. B", qr: "a.jpg", map: "m.jpg" },
      ],
      texts: {
        menu: [["To begin", "Soto"]], schedule: [["08.00", "Arrive", ""]], "guestBook.questions": ["Advice?"], "wishCards.rows": ["a"],
        loveStory: ["We met"], quote: ["Ours"], venueMap: ["Jl. A"], promises: [["x"]], "letter.dearest": "Hi", "invitation.storyIntro": ["s"],
      },
      pieces: { x: { inOrder: true, paper: "f4", options: { counts: { a: 2 } } } },
    });
    await store.addPhoto(p.id, "a.jpg", await makeImage());
    const d = await store.duplicate(s.id, { bride: "Ayu", groom: "Bagus" });
    expect(d.id).not.toBe(p.id);
    expect(d).toMatchObject({ themeId: "sunflower", lang: "id", religious: { bismillah: true, islamic: true }, rsvpBy: "", families: [], photos: [], photoMeta: {}, archived: false });
    expect(d.pieces).toEqual({ x: { inOrder: false, paper: "f4", options: { counts: { a: 2 } } } });
    expect(d.texts).toEqual({ menu: [["To begin", "Soto"]], schedule: [["08.00", "Arrive", ""]], "guestBook.questions": ["Advice?"], "wishCards.rows": ["a"] });
    expect(d.couple.bride).toMatchObject({ short: "Ayu", full: "", father: "", nickname: "", instagram: "" });
    expect(d.couple.groom).toMatchObject({ short: "Bagus", full: "" });
    expect(d.events.map((e: Record<string, string>) => [e.type, e.start, e.end, e.date, e.venue, e.address, e.mapUrl, e.qr, e.map])).toEqual([
      ["akad", "07.30", "09.00", "", "", "", "", "", ""], ["resepsi", "08.00", "", "", "", "", "", "", ""],
    ]);
    await expect(fs.access(store.photoPath(d.id, "a.jpg"))).rejects.toThrow();
    expect(await store.get(d.id)).toEqual(d);
  });

  test("the copy is marked as one in the list until its short names change", async () => {
    const p = await mk();
    const d = await store.duplicate(p.id);
    expect(d.copyOf).toEqual({ id: p.id, bride: p.couple.bride.short, groom: p.couple.groom.short });
    const row = async (id: string) => (await store.list()).find((r) => r.id === id) as { copy?: boolean };
    expect((await row(d.id)).copy).toBe(true);
    expect((await row(p.id)).copy).toBeUndefined();
    await store.save({ ...d, couple: { ...d.couple, bride: { ...d.couple.bride, short: "Ayu" } } });
    expect((await row(d.id)).copy).toBeUndefined();
  });
});

describe("keepOnDuplicate", () => {
  test("keeps generic wording", () => {
    for (const k of ["schedule", "menu", "guestBook.questions", "guestBook.tableHeads", "guestBook.who", "wishCards.questions", "wishCards.rows", "invitation.weddingOf", "banner.greeting", "dateNight.rows"]) {
      expect(keepOnDuplicate(k), k).toBe(true);
    }
  });
  test("drops keys whose last segment is personal", () => {
    for (const k of ["loveStory", "story", "quote", "venueMap", "letter", "vows", "promises", "dearest", "invitation.storyIntro", "keepsake.quote", "letter.dearest", "Quote"]) {
      expect(keepOnDuplicate(k), k).toBe(false);
    }
  });
  test("only the last segment counts", () => {
    expect(keepOnDuplicate("quote.label")).toBe(true);
    expect(keepOnDuplicate("a.b.vows")).toBe(false);
  });
});

describe("writes", () => {
  function flakyRename(failures: number, code = "EPERM") {
    const calls = { n: 0 };
    const io = {
      ...fs,
      rename: async (from: string, to: string) => {
        calls.n++;
        if (calls.n <= failures) throw Object.assign(new Error(`${code}: operation not permitted, rename`), { code });
        return fs.rename(from, to);
      },
    } as typeof fs;
    return { io, calls };
  }

  test("a rename blocked for a moment is retried", async () => {
    const p = await mk();
    const { io, calls } = flakyRename(3);
    const saved = await createStore(dir, { fs: io }).save({ ...p, rsvpBy: "2027-01-01" });
    expect(calls.n).toBe(4);
    expect(saved.rsvpBy).toBe("2027-01-01");
    expect((await readFile(p.id)).rsvpBy).toBe("2027-01-01");
    expect((await readFile(p.id, "project.json.bak")).rsvpBy).toBe("");
    expect((await fs.readdir(path.join(dir, "projects", p.id))).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });

  test("a rename that stays blocked fails, leaves no tmp file and keeps the old file", async () => {
    const p = await mk();
    const { io, calls } = flakyRename(Infinity);
    const t0 = Date.now();
    await expect(createStore(dir, { fs: io }).save({ ...p, rsvpBy: "2027-01-01" })).rejects.toMatchObject({ code: "EPERM" });
    expect(calls.n).toBeGreaterThanOrEqual(8);
    expect(calls.n).toBeLessThanOrEqual(12);
    expect(Date.now() - t0).toBeLessThan(3000);
    expect((await fs.readdir(path.join(dir, "projects", p.id))).filter((f) => f.endsWith(".tmp"))).toEqual([]);
    expect((await store.get(p.id)).rsvpBy).toBe("");
  });

  test("other rename errors are not retried", async () => {
    const p = await mk();
    const { io, calls } = flakyRename(Infinity, "ENOSPC");
    await expect(createStore(dir, { fs: io }).save(p)).rejects.toMatchObject({ code: "ENOSPC" });
    expect(calls.n).toBe(1);
  });
});
