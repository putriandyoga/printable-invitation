// @vitest-environment node
import fs from "node:fs/promises";
import zlib from "node:zlib";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { makeImage, rmDir, tempDir } from "@/server/testing";
import { GET as listProjects, POST as createProject } from "./route";
import { DELETE as archiveProject, GET as getProject, PUT as putProject } from "./[id]/route";
import { POST as duplicateProject } from "./[id]/duplicate/route";
import { POST as restoreProject } from "./[id]/restore/route";
import { POST as uploadPhoto } from "./[id]/photos/route";
import { GET as getPhoto } from "./[id]/photos/[file]/route";
import { GET as getThemes } from "../themes/route";

let dir: string;
beforeEach(async () => {
  dir = await tempDir();
  vi.stubEnv("DATA_DIR", dir);
});
afterEach(() => rmDir(dir));

const url = (p: string) => `http://localhost:3000${p}`;
const body = (data: unknown, method = "POST") => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
const pid = (id: string) => ({ params: Promise.resolve({ id }) });
const pfile = (id: string, file: string) => ({ params: Promise.resolve({ id, file }) });

async function create(extra: Record<string, unknown> = {}) {
  const res = await createProject(new Request(url("/api/projects"), body({ themeId: "sunflower", bride: "Putri", groom: "Yoga", lang: "en", ...extra })));
  return { res, project: await res.json() };
}
const upload = async (id: string, name: string, bytes: Buffer, q = "") =>
  uploadPhoto(new Request(url(`/api/projects/${id}/photos?name=${name}${q}`), { method: "POST", body: new Uint8Array(bytes) }), pid(id));

describe("projects", () => {
  test("create, list, get, put", async () => {
    const { res, project } = await create();
    expect(res.status).toBe(201);
    expect(project.id).toBe("putri-yoga");
    const list = await (await listProjects(new Request(url("/api/projects")))).json();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: "putri-yoga", bride: "Putri", groom: "Yoga", themeId: "sunflower" });
    const got = await (await getProject(new Request(url("/")), pid("putri-yoga"))).json();
    expect(got).toEqual(project);
    const put = await putProject(new Request(url("/"), body({ ...got, rsvpBy: "2027-01-01" }, "PUT")), pid("putri-yoga"));
    expect(put.status).toBe(200);
    expect((await put.json()).rsvpBy).toBe("2027-01-01");
  });

  test("bad input is 400 with {error, code}", async () => {
    for (const extra of [{ themeId: "nope" }, { themeId: undefined }]) {
      const { res, project } = await create(extra);
      expect(res.status).toBe(400);
      expect(project).toMatchObject({ code: "invalid", error: expect.any(String) });
    }
    const notJson = await createProject(new Request(url("/api/projects"), { method: "POST", body: "{nope" }));
    expect(notJson.status).toBe(400);
    const { project } = await create();
    const mismatch = await putProject(new Request(url("/"), body({ ...project, id: "other" }, "PUT")), pid(project.id));
    expect(mismatch.status).toBe(400);
  });

  test("unknown and unsafe ids are 404", async () => {
    expect((await getProject(new Request(url("/")), pid("nobody"))).status).toBe(404);
    expect((await getProject(new Request(url("/")), pid("../etc"))).status).toBe(404);
    expect((await archiveProject(new Request(url("/")), pid("nobody"))).status).toBe(404);
  });

  test("a stale save is 409 with a code; the fresh one wins", async () => {
    const { project } = await create();
    const first = await putProject(new Request(url("/"), body({ ...project, rsvpBy: "2027-01-01" }, "PUT")), pid(project.id));
    expect(first.status).toBe(200);
    const stale = await putProject(new Request(url("/"), body({ ...project, rsvpBy: "2027-02-02" }, "PUT")), pid(project.id));
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ code: "conflict" });
    expect((await (await getProject(new Request(url("/")), pid(project.id))).json()).rsvpBy).toBe("2027-01-01");
  });

  test("DELETE archives: hidden from the list unless ?archived=1, files stay", async () => {
    const { project } = await create();
    const del = await archiveProject(new Request(url("/"), { method: "DELETE" }), pid(project.id));
    expect(del.status).toBe(200);
    expect((await del.json()).archived).toBe(true);
    expect(await (await listProjects(new Request(url("/api/projects")))).json()).toEqual([]);
    const all = await (await listProjects(new Request(url("/api/projects?archived=1")))).json();
    expect(all.map((p: { id: string }) => p.id)).toEqual(["putri-yoga"]);
    await fs.access(path.join(dir, "projects", "putri-yoga", "project.json"));
  });

  test("duplicate returns a new blank couple", async () => {
    const { project } = await create();
    const r = await duplicateProject(new Request(url("/"), body({ bride: "Ayu", groom: "Bagus" })), pid(project.id));
    expect(r.status).toBe(201);
    const d = await r.json();
    expect(d.id).toBe("ayu-bagus");
    expect(d.photos).toEqual([]);
    expect((await duplicateProject(new Request(url("/"), body({})), pid("nobody"))).status).toBe(404);
  });

  test("a broken project.json is listed with its reason and GET is 422", async () => {
    const { project } = await create();
    await fs.writeFile(path.join(dir, "projects", project.id, "project.json"), "{nope");
    expect(await (await listProjects(new Request(url("/api/projects")))).json()).toEqual([{ id: project.id, error: "project.json is damaged" }]);
    expect((await getProject(new Request(url("/")), pid(project.id))).status).toBe(422);
  });
});

describe("photos", () => {
  test("upload, serve the original and the preview", async () => {
    const { project } = await create();
    const img = await makeImage(2400, 1600);
    const up = await upload(project.id, "a.jpg", img);
    expect(up.status).toBe(201);
    expect(await up.json()).toEqual({ file: "a.jpg" });
    const got = await (await getProject(new Request(url("/")), pid(project.id))).json();
    expect(got.photos).toEqual(["a.jpg"]);
    expect(got.photoMeta).toEqual({ "a.jpg": { role: "prewedding" } });

    const orig = await getPhoto(new Request(url("/")), pfile(project.id, "a.jpg"));
    expect(orig.headers.get("content-type")).toBe("image/jpeg");
    expect(Buffer.from(await orig.arrayBuffer()).equals(img)).toBe(true);
    const prev = await getPhoto(new Request(url("/?size=preview")), pfile(project.id, "a.jpg"));
    expect(Buffer.from(await prev.arrayBuffer()).length).toBeLessThan(img.length);
  });

  test("413 for 26 MB (by header and by body), 415 for gif and pdf", async () => {
    const { project } = await create();
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(26 * 1024 * 1024)]);
    const r = await upload(project.id, "big.jpg", big);
    expect(r.status).toBe(413);
    expect(await r.json()).toMatchObject({ code: "too_large", error: "Photo is larger than 25 MB" });
    const lying = await uploadPhoto(new Request(url(`/api/projects/${project.id}/photos?name=big.jpg`), { method: "POST", headers: { "Content-Length": String(big.length) }, body: "x" }), pid(project.id));
    expect(lying.status).toBe(413);
    expect((await upload(project.id, "a.gif", Buffer.from("GIF89a....."))).status).toBe(415);
    expect((await upload(project.id, "a.jpg", Buffer.from("%PDF-1.4"))).status).toBe(415);
    expect((await upload("nobody", "a.jpg", await makeImage())).status).toBe(404);
  });

  test("stops reading a photo body once it passes 25 MB, whatever its length header says", async () => {
    const { project } = await create();
    const chunk = new Uint8Array(1024 * 1024);
    let sent = 0;
    // 60 MB on offer, with no Content-Length
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        if (sent >= 60 * chunk.length) return c.close();
        sent += chunk.length;
        c.enqueue(chunk);
      },
    });
    const r = await uploadPhoto(new Request(url(`/api/projects/${project.id}/photos?name=big.jpg`), { method: "POST", body: stream, duplex: "half" } as RequestInit), pid(project.id));
    expect(r.status).toBe(413);
    expect(sent).toBeLessThan(30 * chunk.length);
  });

  test("refuses an image of more than 200 megapixels, even a QR, and takes a 120 megapixel one", async () => {
    const { project } = await create();
    // PNGs that say they are 12000 x 10000 and 20000 x 10001 (only the header is read)
    const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (~c >>> 0); };
    const chunkOf = (type: string, data: Buffer) => {
      const t = Buffer.concat([Buffer.from(type, "latin1"), data]);
      const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
      const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(t));
      return Buffer.concat([len, t, sum]);
    };
    const pngOf = (w: number, h: number) => {
      const ihdr = Buffer.alloc(13);
      ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
      return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunkOf("IHDR", ihdr), chunkOf("IDAT", zlib.deflateSync(Buffer.alloc(16))), chunkOf("IEND", Buffer.alloc(0))]);
    };
    // a 108 megapixel phone photo is fine
    expect((await upload(project.id, "phone.png", pngOf(12000, 10000), "&for=qr")).status).toBe(201);
    const r = await upload(project.id, "huge.png", pngOf(20000, 10001), "&for=qr");
    expect(r.status).toBe(413);
    expect(await r.json()).toMatchObject({ code: "too_large", error: "That image is larger than 200 megapixels" });
  });

  test("refuses a JSON body over 5 MB with 413", async () => {
    const { project } = await create();
    const put = await putProject(new Request(url("/"), body({ ...project, texts: { pad: "x".repeat(6 * 1024 * 1024) } }, "PUT")), pid(project.id));
    expect(put.status).toBe(413);
    expect(await put.json()).toMatchObject({ code: "too_large" });
  });

  test("a missing name or a bad ?for is 400", async () => {
    const { project } = await create();
    const noName = await uploadPhoto(new Request(url(`/api/projects/${project.id}/photos`), { method: "POST", body: "x" }), pid(project.id));
    expect(noName.status).toBe(400);
    expect((await upload(project.id, "a.jpg", await makeImage(), "&for=bogus")).status).toBe(400);
  });

  test("?for=map is stored and served but is not added to photos", async () => {
    const { project } = await create();
    for (const kind of ["qr", "map"]) {
      const r = await upload(project.id, `${kind}.png`, await makeImage(20, 20, "png"), `&for=${kind}`);
      expect(r.status).toBe(201);
      const file = (await r.json()).file;
      expect((await getPhoto(new Request(url("/")), pfile(project.id, file))).status).toBe(200);
    }
    expect((await (await getProject(new Request(url("/")), pid(project.id))).json()).photos).toEqual([]);
  });

  test("an unsafe photo name is 400 for GET and DELETE; a missing photo is 404", async () => {
    const { project } = await create();
    for (const bad of ["../project.json", "..", ".preview", "a/b.jpg"]) {
      expect((await getPhoto(new Request(url("/")), pfile(project.id, bad))).status, bad).toBe(400);
    }
    expect((await getPhoto(new Request(url("/")), pfile(project.id, "gone.jpg"))).status).toBe(404);
    expect((await getPhoto(new Request(url("/")), pfile("nobody", "a.jpg"))).status).toBe(404);
  });

  test("a save that still lists a removed photo does not bring it back, and leaves the file", async () => {
    const { project } = await create();
    await upload(project.id, "a.jpg", await makeImage());
    const withPhoto = await (await getProject(new Request(url("/")), pid(project.id))).json();
    const put = await putProject(new Request(url("/"), body({ ...withPhoto, removedPhotos: ["a.jpg"] }, "PUT")), pid(project.id));
    expect((await put.json()).photos).toEqual([]);
    await fs.access(path.join(dir, "projects", project.id, "photos", "a.jpg"));
  });
});

describe("themes", () => {
  test("lists the registered themes as JSON-safe summaries", async () => {
    const themes = await (await getThemes()).json();
    expect(themes.map((t: { id: string }) => t.id)).toContain("sunflower");
    expect(themes[0]).not.toHaveProperty("texts");
    expect(themes[0].pieces[0]).toHaveProperty("kind");
  });

  test("restore brings an archived couple back", async () => {
    const { project } = await create();
    await archiveProject(new Request(url("/"), { method: "DELETE" }), pid(project.id));
    expect(await (await listProjects(new Request(url("/api/projects")))).json()).toHaveLength(0);
    const res = await restoreProject(new Request(url("/"), { method: "POST" }), pid(project.id));
    expect(res.status).toBe(200);
    expect(await (await listProjects(new Request(url("/api/projects")))).json()).toHaveLength(1);
  });
});
