// Ported from studio/test/ghostscript.test.js: the lookup cases (no server needed). The export
// cases (missing, real and failing Ghostscript) are in test-print/ghostscript.test.js.
import { describe, expect, it } from "vitest";
import { findGhostscript, ghostscriptPath } from "./ghostscript";

const WIN = { platform: "win32", env: {} };
const gsPath = (v: string, exe = "gswin64c.exe") => `C:\\Program Files\\gs\\gs${v}\\bin\\${exe}`;

describe("findGhostscript", () => {
  it("windows: newest installed gs wins, compared numerically", () => {
    const have = [gsPath("10.04.0"), gsPath("9.56.1"), gsPath("9.9")];
    const found = findGhostscript({ ...WIN, exists: (p) => have.includes(p), listDir: () => ["gs9.56.1", "gs10.04.0", "gs9.9", "other"] });
    expect(found).toBe(gsPath("10.04.0"));
  });

  it("windows: PATH entry wins over Program Files; missing gives null", () => {
    const onPath = "D:\\tools\\gswin64c.exe";
    expect(findGhostscript({ platform: "win32", env: { PATH: "C:\\x;D:\\tools" }, exists: (p) => p === onPath, listDir: () => [] })).toBe(onPath);
    expect(findGhostscript({ ...WIN, exists: () => false, listDir: () => { throw new Error("no dir"); } })).toBeNull();
  });

  it("windows: the 32-bit gswin32c is found too, on PATH or installed", () => {
    const onPath = "D:\\tools\\gswin32c.exe";
    expect(findGhostscript({ platform: "win32", env: { Path: "D:\\tools" }, exists: (p) => p === onPath, listDir: () => [] })).toBe(onPath);
    const installed = gsPath("10.02.1", "gswin32c.exe");
    expect(findGhostscript({ ...WIN, exists: (p) => p === installed, listDir: () => ["gs10.02.1"] })).toBe(installed);
  });

  it("other platforms: gs on PATH", () => {
    const exists = (p: string) => p === "/opt/bin/gs";
    expect(findGhostscript({ platform: "linux", env: { PATH: "/usr/bin:/opt/bin" }, exists })).toBe("/opt/bin/gs");
    expect(findGhostscript({ platform: "linux", env: { PATH: "/usr/bin" }, exists })).toBeNull();
  });
});

describe("ghostscriptPath", () => {
  it("GHOSTSCRIPT=none turns it off; a path picks that one", () => {
    expect(ghostscriptPath({ GHOSTSCRIPT: "none", PATH: "/usr/bin" })).toBeNull();
    expect(ghostscriptPath({ GHOSTSCRIPT: "/x/gs" })).toBe("/x/gs");
  });
});
