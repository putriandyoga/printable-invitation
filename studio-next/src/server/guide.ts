// The guide book in docs/guide: one Markdown file per chapter, read while the app is built.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type Chapter = { slug: string; title: string; summary: string; body: string };

const guideDir = () => path.join(process.cwd(), "docs", "guide");
export const imageDir = () => path.join(guideDir(), "img");

/** Every chapter in file-name order. The "# " heading is the title; `body` is what follows it. */
export function chapters(): Chapter[] {
  return readdirSync(guideDir())
    .filter((f) => /^\d\d-[a-z0-9-]+\.md$/.test(f))
    .sort()
    .map((file) => {
      const source = readFileSync(path.join(guideDir(), file), "utf8").replace(/\r\n/g, "\n");
      const title = /^# (.+)$/m.exec(source)?.[1].trim() ?? file;
      const body = source.replace(/^# .+\n+/, "");
      // The first plain paragraph, without Markdown marks, as the index's one-line description.
      const first = body.split("\n\n").find((block) => /^[A-Za-z]/.test(block)) ?? "";
      const summary = first.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*`]/g, "").split(/(?<=\.)\s/)[0];
      return { slug: file.slice(0, -3), title, summary, body };
    });
}

/** The screenshot file names. Nothing else in docs/guide is ever served. */
export const images = (): string[] => readdirSync(imageDir()).filter((f) => /^[a-z0-9-]+\.png$/.test(f));
