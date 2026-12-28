// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTheme } from "../../scripts/new-theme.mjs";

const app = path.join(import.meta.dirname, "..", "..");
let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "new-theme-"));
  fs.mkdirSync(path.join(root, "src", "themes"), { recursive: true });
  fs.copyFileSync(path.join(app, "src", "themes", "registry.ts"), path.join(root, "src", "themes", "registry.ts"));
  fs.cpSync(path.join(app, "public", "themes", "sunflower"), path.join(root, "public", "themes", "sunflower"), { recursive: true });
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

const read = (p: string) => fs.readFileSync(path.join(root, p), "utf8");

describe("new-theme", () => {
  it("writes the theme's files and registers it", async () => {
    const out = await createTheme(root, "demo-two", 'Demo "Two"');
    for (const f of ["theme.ts", "core-art.js", "texts.js"]) expect(fs.existsSync(path.join(root, "src/themes/demo-two", f)), f).toBe(true);
    for (const f of ["fonts.css", "fonts/OFL.txt", "preview.png"]) expect(fs.existsSync(path.join(root, "public/themes/demo-two", f)), f).toBe(true);
    for (const m of read("public/themes/demo-two/fonts.css").matchAll(/url\("([^"]+)"\)/g)) {
      expect(fs.existsSync(path.join(root, "public/themes/demo-two", m[1])), m[1]).toBe(true);
    }
    expect(read("src/themes/demo-two/theme.ts")).toContain('name: "Demo \\"Two\\""');
    const registry = read("src/themes/registry.ts");
    expect(registry).toContain('import demoTwoTheme from "./demo-two/theme";');
    expect(registry).toMatch(/^ {2}demoTwoTheme,$/m);
    expect(out.registered).toBe(true);
  });

  it("prints the lines to add when the registry has no marker", async () => {
    fs.writeFileSync(path.join(root, "src/themes/registry.ts"), "const THEMES = [];\n");
    const out = await createTheme(root, "demo", "Demo");
    expect(out.registered).toBe(false);
    expect(out.lines).toEqual(['import demoTheme from "./demo/theme";', "  demoTheme,"]);
  });

  it("refuses a bad id, a missing name and an existing theme", async () => {
    await expect(createTheme(root, "../x", "X")).rejects.toThrow(/id/);
    await expect(createTheme(root, "Demo", "X")).rejects.toThrow(/id/);
    await expect(createTheme(root, "demo", " ")).rejects.toThrow(/name/);
    await expect(createTheme(root, "sunflower", "X")).rejects.toThrow(/already/);
  });
});
