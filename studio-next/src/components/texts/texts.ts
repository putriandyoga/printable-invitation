// A piece's wording in a textarea: rows are lines, columns are separated by " | ".
// Ported from the old studio's web/project/pieces.js.

/* eslint-disable @typescript-eslint/no-explicit-any */
export type TextShape = { kind: "text" } | { kind: "lines" } | { kind: "rows"; cols: number };

/** Names for keys whose last segment reads poorly on its own. */
const TEXT_LABELS: Record<string, string> = {
  schedule: "Order of the day",
  menu: "Menu",
  promises: "Promises",
  quote: "Quote",
  loveStory: "Our love story",
  venueMap: "Street names on the map",
  amp: "Ampersand",
  programme: "Programme",
  questions: "Questions for guests",
};

/** How to fill in a list, for keys with fixed columns. */
const TEXT_HINTS: Record<string, string> = {
  schedule: "One row per line: time | event | note.",
  menu: "One row per line: course | dish.",
  promises: "One row per line: first line | second line.",
  venueMap: "Up to 4 names, one per line.",
  programme: "One moment per line. Add a time before a | if you like: 09.00 | Kirab pengantin.",
  questions: "One question per line. Guests tick the bride, the groom or both.",
};

export function shapeOf(def: unknown): TextShape {
  if (typeof def === "string" || def === undefined || def === null) return { kind: "text" };
  if (Array.isArray(def) && def.length && Array.isArray(def[0])) return { kind: "rows", cols: def[0].length };
  return { kind: "lines" };
}

export function toText(v: unknown): string {
  if (v === undefined || v === null) return "";
  if (Array.isArray(v)) return v.map((r) => (Array.isArray(r) ? r.join(" | ") : String(r))).join("\n");
  return String(v);
}

/** undefined means "no override: use the theme's wording". */
export function fromText(s: string, shape: TextShape): any {
  if (!s.trim()) return undefined;
  if (shape.kind === "text") return s;
  const lines = s.replace(/\r/g, "").split("\n");
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (shape.kind === "rows") return lines.filter((l) => l.trim()).map((l) => l.split("|").map((c) => c.trim()));
  return lines.map((l) => l.trim());
}

const lastSegment = (key: string) => key.split(".").pop() || key;

/** The key's last segment in sentence case: "invitation.weddingOf" is "Wedding of". */
export function labelFor(key: string): string {
  const last = lastSegment(key);
  if (TEXT_LABELS[last]) return TEXT_LABELS[last];
  const words = last.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** How to write this text, for lists and tables. */
export function hintFor(key: string, shape: TextShape): string {
  const last = lastSegment(key);
  if (TEXT_HINTS[last]) return TEXT_HINTS[last];
  if (shape.kind === "rows") return `One row per line, ${shape.cols} parts separated by |.`;
  if (shape.kind === "lines") return "One per line.";
  return "";
}
