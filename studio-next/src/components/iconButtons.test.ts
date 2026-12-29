// @vitest-environment node
// Every icon-only button (daisyUI btn-square / btn-circle) carries a tooltip (title) that says
// what it does, besides its aria-label.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const src = path.join(process.cwd(), "src");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.tsx$/.test(n) && !/\.test\.tsx$/.test(n) ? [p] : [];
  });

describe("icon-only buttons", () => {
  it("have a title tooltip", () => {
    const missing: string[] = [];
    for (const f of files(src)) {
      const text = readFileSync(f, "utf8");
      // the opening tag of each button or label styled as a square or round icon button
      for (const m of text.matchAll(/<(button|label|a)\b(?:=>|[^>])*?>/g)) {
        if (/\bbtn-(square|circle)\b/.test(m[0]) && !/\btitle=/.test(m[0])) missing.push(`${path.relative(src, f)}: ${m[0].slice(0, 90)}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
