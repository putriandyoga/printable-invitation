// @vitest-environment node
// The export, files, reveal and settings routes without a browser: exportPiece and revealFile are
// stubbed; the real PDFs are tested in test-print/export.test.js.
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { rmDir, tempDir } from "@/server/testing";

const exportPiece = vi.fn();
const revealFile = vi.fn();
vi.mock("@/server/export", async (orig) => ({ ...((await orig()) as object), exportPiece: (a: unknown) => exportPiece(a) }));
vi.mock("@/server/reveal", async (orig) => ({ ...((await orig()) as object), revealFile: (f: string) => revealFile(f) }));

const { POST: createProject } = await import("./route");
const { GET: getProject, PUT: putProject } = await import("./[id]/route");
const { POST: exportRoute } = await import("./[id]/export/route");
const { GET: listFiles } = await import("./[id]/files/route");
const { GET: getFile } = await import("./[id]/files/[file]/route");
const { POST: reveal } = await import("./[id]/reveal/route");
const { GET: settings } = await import("../settings/route");

let dir: string;
beforeEach(async () => {
  dir = await tempDir();
  vi.stubEnv("DATA_DIR", dir);
  exportPiece.mockReset();
  revealFile.mockReset();
  exportPiece.mockImplementation(async ({ pieceId, bleed }: { pieceId: string; bleed: boolean }) => ({ files: [`exports/${pieceId}${bleed ? "-bleed" : ""}.pdf`], warnings: [`${pieceId} warning`] }));
});
afterEach(() => rmDir(dir));

const url = (p: string) => `http://localhost:3000${p}`;
const post = (p: string, data: unknown, headers: Record<string, string> = {}) =>
  new Request(url(p), { method: "POST", headers: { "Content-Type": "application/json", host: "localhost:3000", ...headers }, body: JSON.stringify(data) });
const pid = (id: string) => ({ params: Promise.resolve({ id }) });
const pfile = (id: string, file: string) => ({ params: Promise.resolve({ id, file }) });

async function couple(pieces: Record<string, unknown> = {}) {
  const created = await (await createProject(post("/api/projects", { themeId: "sunflower", bride: "Putri", groom: "Yoga" }))).json();
  const got = await (await getProject(new Request(url("/")), pid(created.id))).json();
  const res = await putProject(new Request(url("/"), { method: "PUT", body: JSON.stringify({ ...got, pieces }) }), pid(created.id));
  expect(res.status).toBe(200);
  return created.id as string;
}

describe("POST /api/projects/[id]/export", () => {
  test("no pieces given: every ticked piece, in the theme's order, results per piece", async () => {
    const id = await couple({ "voting-poster": { inOrder: true, options: {} }, "wish-cards": { inOrder: true, options: {} }, "date-night": { inOrder: false, options: {} }, "gone-piece": { inOrder: true, options: {} } });
    const res = await exportRoute(post(`/api/projects/${id}/export`, { cmyk: true, bleed: true }), pid(id));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results.map((r: { pieceId: string }) => r.pieceId)).toEqual(["wish-cards", "voting-poster"]);
    expect(exportPiece.mock.calls.map(([a]) => [a.pieceId, a.bleed, a.cmyk])).toEqual([["wish-cards", false, true], ["voting-poster", true, true]]);
    expect(body.results[0].warnings).toEqual(["Wish cards is printed several to a sheet, so it was exported without bleed.", "wish-cards warning"]);
    expect(body.files).toEqual(["exports/wish-cards.pdf", "exports/voting-poster-bleed.pdf"]);
    expect(body.warnings).toContain("voting-poster warning");
  });

  test("nothing ticked, a bad list, an unknown piece or a wrong paper: 400 and nothing exported", async () => {
    const id = await couple();
    for (const data of [{}, { pieces: "wish-cards" }, { pieces: [] }, { pieces: ["wish-cards", "nope"] }, { pieces: ["voting-poster"], paper: "a9" }, { pieces: ["voting-poster", "wish-cards"], paper: "a3" }]) {
      const res = await exportRoute(post(`/api/projects/${id}/export`, data), pid(id));
      expect(res.status, JSON.stringify(data)).toBe(400);
      expect((await res.json()).code).toBe("invalid");
    }
    expect(exportPiece).not.toHaveBeenCalled();
    expect((await exportRoute(post("/api/projects/nobody/export", { pieces: ["wish-cards"] }), pid("nobody"))).status).toBe(404);
  });

  test("one piece failing keeps the others; all failing is 500", async () => {
    const id = await couple({ "wish-cards": { inOrder: true, options: {} }, "voting-poster": { inOrder: true, options: {} } });
    exportPiece.mockImplementationOnce(async () => { throw new Error("The print view didn't finish loading: timeout"); });
    let body = await (await exportRoute(post(`/api/projects/${id}/export`, {}), pid(id))).json();
    expect(body.results[0]).toMatchObject({ pieceId: "wish-cards", files: [], error: "The print view didn't finish loading: timeout" });
    expect(body.results[1].files).toEqual(["exports/voting-poster.pdf"]);
    exportPiece.mockRejectedValue(new Error("boom"));
    const res = await exportRoute(post(`/api/projects/${id}/export`, { pieces: ["voting-poster"] }), pid(id));
    expect(res.status).toBe(500);
    body = await res.json();
    expect(body).toMatchObject({ error: "Voting poster: boom", code: "export_failed" });
    // the PDF maker missing is said as it is, with its own code
    const { BrowserMissingError, BROWSER_MISSING } = await import("@/server/export");
    exportPiece.mockRejectedValue(new BrowserMissingError());
    const missing = await exportRoute(post(`/api/projects/${id}/export`, { pieces: ["voting-poster"] }), pid(id));
    expect(missing.status).toBe(500);
    const mbody = await missing.json();
    expect(mbody).toMatchObject({ error: BROWSER_MISSING, code: "browser_missing" });
    expect(mbody.results[0].code).toBe("browser_missing");
  });
});

describe("files", () => {
  async function withExports(id: string, names: string[]) {
    const ex = path.join(dir, "projects", id, "exports");
    await fs.mkdir(ex, { recursive: true });
    for (const [i, n] of names.entries()) {
      await fs.writeFile(path.join(ex, n), `%PDF-${n}`);
      const t = new Date(2027, 0, 1, 10, i);
      await fs.utimes(path.join(ex, n), t, t);
    }
    return ex;
  }

  test("lists the PDFs, newest first, and skips anything else", async () => {
    const id = await couple();
    await withExports(id, ["wish-cards-a4-landscape-20270101-1000.pdf", "voting-poster-a3-20270101-1001-bleed.pdf", "voting-poster-a3-20270101-1001-bleed-cmyk.pdf", "notes.txt"]);
    const body = await (await listFiles(new Request(url("/")), pid(id))).json();
    expect(body.files.map((f: { name: string }) => f.name)).toEqual(["voting-poster-a3-20270101-1001-bleed-cmyk.pdf", "voting-poster-a3-20270101-1001-bleed.pdf", "wish-cards-a4-landscape-20270101-1000.pdf"]);
    expect(body.files[0]).toMatchObject({ cmyk: true, bleed: true });
    expect(body.files[2]).toMatchObject({ cmyk: false, bleed: false, size: "%PDF-wish-cards-a4-landscape-20270101-1000.pdf".length });
    const empty = await couple();
    expect((await (await listFiles(new Request(url("/")), pid(empty))).json()).files).toEqual([]);
    expect((await listFiles(new Request(url("/")), pid("nobody"))).status).toBe(404);
  });

  test("downloads one, opens it inline, and never reaches outside exports/", async () => {
    const id = await couple();
    await withExports(id, ["a.pdf"]);
    let res = await getFile(new Request(url("/?download=1")), pfile(id, "a.pdf"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="a.pdf"');
    expect(await res.text()).toBe("%PDF-a.pdf");
    res = await getFile(new Request(url("/")), pfile(id, "a.pdf"));
    expect(res.headers.get("content-disposition")).toBe('inline; filename="a.pdf"');
    for (const bad of ["../project.json", "..%2Fproject.json", "project.json", "..", "a.pdf/../../x.pdf"]) {
      expect((await getFile(new Request(url("/")), pfile(id, bad))).status, bad).toBe(400);
    }
    expect((await getFile(new Request(url("/")), pfile(id, "gone.pdf"))).status).toBe(404);
    expect((await getFile(new Request(url("/")), pfile("../x", "a.pdf"))).status).toBe(404);
  });

  test("open folder: only on the studio's own computer, only an export that is there", async () => {
    const id = await couple();
    const ex = await withExports(id, ["a.pdf"]);
    let res = await reveal(post(`/api/projects/${id}/reveal`, { file: "exports/a.pdf" }), pid(id));
    expect(res.status).toBe(200);
    expect(revealFile).toHaveBeenCalledWith(path.join(ex, "a.pdf"));
    res = await reveal(post(`/api/projects/${id}/reveal`, { file: "exports/a.pdf" }, { host: "studio.example.com" }), pid(id));
    expect(res.status).toBe(403);
    for (const file of ["../project.json", "exports/../project.json", "photos/x.jpg", "C:\\x\\a.pdf", 7]) {
      expect((await reveal(post(`/api/projects/${id}/reveal`, { file }), pid(id))).status, String(file)).toBe(400);
    }
    expect((await reveal(post(`/api/projects/${id}/reveal`, { file: "exports/gone.pdf" }), pid(id))).status).toBe(404);
    expect(revealFile).toHaveBeenCalledTimes(1);
  });
});

describe("GET /api/settings", () => {
  test("the data folder, Ghostscript, the version and whether Open folder works", async () => {
    vi.stubEnv("GHOSTSCRIPT", "none");
    const local = await (await settings(new Request(url("/api/settings"), { headers: { host: "localhost:3000" } }))).json();
    expect(local).toMatchObject({ dataDir: path.resolve(dir), ghostscript: { found: false, path: null }, canOpenFolder: true });
    expect(local.version).toMatch(/^\d+\.\d+\.\d+/);
    vi.stubEnv("GHOSTSCRIPT", "/opt/gs/bin/gs");
    const hosted = await (await settings(new Request(url("/api/settings"), { headers: { host: "studio.example.com" } }))).json();
    expect(hosted).toMatchObject({ ghostscript: { found: true, path: "/opt/gs/bin/gs" }, canOpenFolder: false });
  });
});
