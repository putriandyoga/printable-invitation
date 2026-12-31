// @vitest-environment node
import { zipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MAX_ENTRIES, readUpload, readZip, writeZip } from "./archive";
import { makeImage, rmDir, tempDir } from "./testing";
import { POST as importPost } from "@/app/api/import/route";
import { GET as download } from "@/app/api/projects/[id]/download/route";
import { POST as createProject } from "@/app/api/projects/route";
import { POST as uploadPhoto } from "@/app/api/projects/[id]/photos/route";

let dir: string;
beforeEach(async () => {
  dir = await tempDir();
  vi.stubEnv("DATA_DIR", dir);
});
afterEach(() => rmDir(dir));

const url = (p: string) => `http://localhost:3000${p}`;
const pid = (id: string) => ({ params: Promise.resolve({ id }) });
const u8 = (s: string) => new TextEncoder().encode(s);
const doImport = (bytes: Uint8Array | string) => importPost(new Request(url("/api/import"), { method: "POST", body: typeof bytes === "string" ? bytes : new Uint8Array(bytes) }));
const proj = (extra: Record<string, unknown> = {}) => ({ schema: 1, themeId: "sunflower", couple: { bride: { short: "Putri" }, groom: { short: "Yoga" } }, ...extra });

describe("zip", () => {
  test("a zip round-trips the project and its photos", async () => {
    const img = await makeImage();
    const out = readZip(writeZip(proj({ photos: ["a.jpg"] }), [{ name: "a.jpg", bytes: img }]));
    expect(out.project).toMatchObject({ themeId: "sunflower" });
    expect(out.photos).toHaveLength(1);
    expect(out.photos[0].name).toBe("a.jpg");
    expect(Buffer.compare(out.photos[0].bytes, img)).toBe(0);
  });

  test.each(["../x", "photos/../../x.jpg", "/abs.json", "photos\\a.jpg", "C:/x.json", "photos/sub/a.jpg", "notes.txt", "photos/.hidden.jpg"])("rejects the entry %s", (name) => {
    const z = zipSync({ "project.json": u8("{}"), [name]: u8("x") });
    expect(() => readZip(z)).toThrow(/does not use|more than|could not/);
  });

  test("rejects too many entries and a zip with no project.json", () => {
    const many: Record<string, Uint8Array> = { "project.json": u8("{}") };
    for (let i = 0; i <= MAX_ENTRIES; i++) many[`photos/p${i}.jpg`] = u8("x");
    expect(() => readZip(zipSync(many))).toThrow(/more than/);
    expect(() => readZip(zipSync({ "photos/a.jpg": u8("x") }))).toThrow(/no project.json/);
  });

  test("a bare json is read too", () => {
    expect(readUpload(Buffer.from(JSON.stringify(proj()))).photos).toEqual([]);
    expect(() => readUpload(Buffer.from("nope"))).toThrow();
  });
});

describe("import", () => {
  test("a taken id gets -2 and the original is untouched", async () => {
    const first = await (await doImport(JSON.stringify(proj({ id: "putri-yoga" })))).json();
    const second = await (await doImport(JSON.stringify(proj()))).json();
    expect(first.project.id).toBe("putri-yoga");
    expect(second.project.id).toBe("putri-yoga-2");
  });

  test("a missing themeId becomes Sunflower; an unknown theme is a 400", async () => {
    const { themeId: _t, ...noTheme } = proj(); // eslint-disable-line @typescript-eslint/no-unused-vars
    const res = await doImport(JSON.stringify(noTheme));
    expect(res.status).toBe(201);
    expect((await res.json()).project.themeId).toBe("sunflower");
    expect((await doImport(JSON.stringify(proj({ themeId: "nope" })))).status).toBe(400);
  });

  test("a zip entry named ../x is rejected with 400", async () => {
    const res = await doImport(zipSync({ "project.json": u8(JSON.stringify(proj())), "../x": u8("x") }));
    expect(res.status).toBe(400);
  });

  test("photos and photoMeta match the files that arrived", async () => {
    const img = await makeImage();
    const z = writeZip(proj({ photos: ["a.jpg", "gone.jpg"], photoMeta: { "a.jpg": { role: "other" }, "gone.jpg": { role: "other" } } }), [{ name: "a.jpg", bytes: img }]);
    const res = await doImport(z);
    const { project, missingPhotos } = await res.json();
    expect(project.photos).toEqual(["a.jpg"]);
    expect(project.photoMeta).toEqual({ "a.jpg": { role: "other" } });
    expect(missingPhotos).toEqual(["gone.jpg"]);
  });

  test("QR codes and maps the events name but the file lacks are reported, and kept ones stay", async () => {
    const img = await makeImage();
    const events = [{ id: "akad", type: "akad", qr: "qr.jpg", map: "akad-map.jpg" }, { id: "resepsi", type: "resepsi", qr: "qr.jpg", map: "" }];
    const z = writeZip(proj({ photos: [], events }), [{ name: "qr.jpg", bytes: img }]);
    const res = await doImport(z);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.missingImages).toEqual(["akad-map.jpg"]);
    expect(body.missingPhotos).toEqual([]);
    // from a .json nothing arrives, so every named image is missing
    const json = await (await doImport(JSON.stringify(proj({ events })))).json();
    expect(json.missingImages).toEqual(["qr.jpg", "akad-map.jpg"]);
  });

  test("a photo that is not an image is rejected and nothing is imported", async () => {
    const z = writeZip(proj({ photos: ["a.jpg"] }), [{ name: "a.jpg", bytes: Buffer.from("not an image") }]);
    expect((await doImport(z)).status).toBe(415);
    const list = await (await import("@/app/api/projects/route")).GET(new Request(url("/api/projects")));
    expect(await list.json()).toEqual([]);
  });
});

describe("download", () => {
  test("data and photos download, and import back as a new couple", async () => {
    const created = await (await createProject(new Request(url("/api/projects"), { method: "POST", body: JSON.stringify({ themeId: "sunflower", bride: "Putri", groom: "Yoga" }) }))).json();
    await uploadPhoto(new Request(url("/api/projects/putri-yoga/photos?name=a.jpg"), { method: "POST", body: new Uint8Array(await makeImage()) }), pid(created.id));
    const json = await download(new Request(url("/api/projects/putri-yoga/download")), pid("putri-yoga"));
    expect(json.headers.get("content-disposition")).toContain("putri-yoga.json");
    expect((await json.json()).photos).toEqual(["a.jpg"]);
    const zip = await download(new Request(url("/api/projects/putri-yoga/download?photos=1")), pid("putri-yoga"));
    expect(zip.headers.get("content-type")).toBe("application/zip");
    const back = await (await doImport(new Uint8Array(await zip.arrayBuffer()))).json();
    expect(back.project.id).toBe("putri-yoga-2");
    expect(back.project.photos).toEqual(["a.jpg"]);
  });
});
