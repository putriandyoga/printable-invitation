// @vitest-environment node
// The export checks and names that need no browser (the old studio's export route refusals),
// ported from studio/test/export.test.js. The PDFs themselves are tested in test-print/.
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sampleProject } from "@/engine/fixtures.js";
import { BROWSER_MISSING, BrowserMissingError, exportName, internalBaseUrl, launchError, planExport, printUrl, stampOf } from "./export";
import { rmDir, tempDir } from "./testing";

const project = (over: Record<string, unknown> = {}) => ({ ...sampleProject(), id: "putri-yoga", ...over });

describe("planExport", () => {
  it("bleed on a piece without bleed is refused", () => {
    expect(() => planExport(project(), { pieceId: "keepsake-set", paperId: "f4", bleed: true }))
      .toThrow("Keepsake set is printed several to a sheet, so it has no bleed option");
  });

  it("says the real reason for the pieces that are not printed several to a sheet", () => {
    expect(() => planExport(project(), { pieceId: "guest-book", bleed: true }))
      .toThrow("Guest book is bound from whole pages, not cut, so it has no bleed option");
    expect(() => planExport(project(), { pieceId: "invitation-folded", bleed: true }))
      .toThrow("Invitation, folded is folded from one sheet, not cut, so it has no bleed option");
  });

  it("unknown piece and wrong paper are refused", () => {
    expect(() => planExport(project(), { pieceId: "nope", paperId: "f4" })).toThrow("Unknown piece nope");
    expect(() => planExport(project(), { pieceId: "keepsake-set", paperId: "a9" })).toThrow("Keepsake set can't be printed on paper a9");
    expect(() => planExport(project({ themeId: "gone" }), { pieceId: "keepsake-set" })).toThrow("The theme gone isn't installed");
  });

  it("a piece that sizes its own page takes only its own paper id, and keeps its own bleed", () => {
    const plan = planExport(project(), { pieceId: "welcome-banner", paperId: "banner", bleed: true });
    expect(plan.paper).toEqual({ id: "banner", w: 760, h: 1010 });
    expect(plan.bleed).toBe(false);
    expect(() => planExport(project(), { pieceId: "welcome-banner", paperId: "a4" })).toThrow("Welcome banner can't be printed on paper a4");
    const sized = project({ pieces: { "welcome-banner": { inOrder: true, options: { widthCm: 60, heightCm: 90, bleedMm: 3 } } } });
    expect(planExport(sized, { pieceId: "welcome-banner" }).paper).toEqual({ id: "banner", w: 606, h: 906 });
  });

  it("no paper: the saved one, else the piece's default", () => {
    expect(planExport(project(), { pieceId: "voting-poster" }).paper.id).toBe("a3");
    expect(planExport(project({ pieces: { "voting-poster": { inOrder: true, paper: "a2", options: {} } } }), { pieceId: "voting-poster" }).paper.id).toBe("a2");
    expect(planExport(project(), { pieceId: "voting-poster", paperId: "a4", bleed: true })).toMatchObject({ bleed: true, paper: { id: "a4" } });
  });
});

describe("export names", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await tempDir();
  });
  afterEach(() => rmDir(dir));

  const now = new Date(2027, 0, 17, 8, 5);
  it("<piece>-<paper>-<stamp>[-bleed].pdf, numbered when taken", async () => {
    expect(stampOf(now)).toBe("20270117-0805");
    expect(await exportName(dir, { pieceId: "keepsake-set", paperId: "f4", bleed: false, now })).toBe("keepsake-set-f4-20270117-0805.pdf");
    expect(await exportName(dir, { pieceId: "voting-poster", paperId: "a3", bleed: true, now })).toBe("voting-poster-a3-20270117-0805-bleed.pdf");
    await fs.writeFile(path.join(dir, "keepsake-set-f4-20270117-0805.pdf"), "x");
    expect(await exportName(dir, { pieceId: "keepsake-set", paperId: "f4", bleed: false, now })).toBe("keepsake-set-f4-20270117-0805-2.pdf");
    await fs.writeFile(path.join(dir, "keepsake-set-f4-20270117-0805-2-cmyk.pdf"), "x");
    expect(await exportName(dir, { pieceId: "keepsake-set", paperId: "f4", bleed: false, now })).toBe("keepsake-set-f4-20270117-0805-3.pdf");
  });

  it("the print url and the server's own address", () => {
    expect(printUrl("http://127.0.0.1:3000", { projectId: "putri-yoga", pieceId: "voting-poster", paperId: "a3", bleed: true }))
      .toBe("http://127.0.0.1:3000/print/putri-yoga/voting-poster?paper=a3&bleed=1");
    expect(internalBaseUrl({ PORT: "4123" })).toBe("http://127.0.0.1:4123");
    expect(internalBaseUrl({})).toBe("http://127.0.0.1:3000");
    expect(internalBaseUrl({ STUDIO_INTERNAL_URL: "http://studio.local:80/" })).toBe("http://studio.local:80");
  });
});

describe("launchError", () => {
  it("turns Playwright's missing-browser error into a plain message", () => {
    const raw = new Error("browserType.launch: Executable doesn't exist at /home/x/.cache/ms-playwright/chromium-1200/chrome-linux/chrome\n Looks like Playwright was just installed or updated. Please run the following command to download new browsers: npx playwright install");
    const out = launchError(raw);
    expect(out).toBeInstanceOf(BrowserMissingError);
    expect((out as BrowserMissingError).message).toBe(BROWSER_MISSING);
    expect((out as BrowserMissingError).code).toBe("browser_missing");
  });

  it("leaves other launch errors alone", () => {
    const raw = new Error("spawn EACCES");
    expect(launchError(raw)).toBe(raw);
  });
});
