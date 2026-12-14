// Copies the shared drawing code (themes/sunflower/art.js, the English labels from texts.js, and cardsFor()
// in pieces/keepsake-set.js)
// between the BEGIN/END markers of the two collection pages, so they never drift from the studio.
//   node scripts/sync-collection.mjs           rewrite the pages
//   node scripts/sync-collection.mjs --check   exit 1 if a page is out of sync, change nothing
// Optional: --dir <folder> reads and writes the pages in that folder instead of collection/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const studio = path.join(here, "..");
const PAGES = ["keepsake-print.html", "keepsake-collection.html"];
const BEGIN = "/* ===== BEGIN shared drawing";
const END = "/* ===== END shared drawing ===== */";
const INDENT = "        ";

export async function sharedDrawing(studioDir = studio) {
  // the English label table the drawing reads (the pages are English pages): theme texts "keepsake.*"
  const { default: TEXTS } = await import(pathToFileURL(path.join(studioDir, "themes/sunflower/texts.js")).href);
  const labels = {};
  for (const [k, v] of Object.entries(TEXTS.en)) if (k.startsWith("keepsake.")) labels[k.slice(9)] = v;
  const table = "var KEEPSAKE_T = " + JSON.stringify(labels, null, 2) + ";\n";
  const read = (f) => fs.readFileSync(path.join(studioDir, "themes/sunflower", f), "utf8");
  // art.js: drop the "pure ES module" line and the exports, so it is plain script code
  const art = read("art.js").split("\n").slice(1).join("\n").replace(/^export /gm, "").replace(/\n+$/, "\n");
  const ks = read("pieces/keepsake-set.js");
  const i = ks.indexOf("function cardsFor(cf) {");
  const j = i < 0 ? -1 : ks.indexOf("\n}\n", i);
  if (j < 0) throw new Error("cardsFor() not found in pieces/keepsake-set.js");
  const cards = ks.slice(i, j + 3);
  return (art + "\n" + table + "\n" + cards).replace(/\n$/, "").split("\n").map((l) => (l ? INDENT + l : l)).join("\n") + "\n";
}

export function syncPage(html, code) {
  const a = html.indexOf(BEGIN);
  const e = html.indexOf(END);
  if (a < 0 || e < 0 || e < a) throw new Error("BEGIN/END shared drawing markers not found");
  const bodyStart = html.indexOf("\n", a) + 1;
  const endLine = html.lastIndexOf("\n", e) + 1;
  return html.slice(0, bodyStart) + code + html.slice(endLine);
}

async function main() {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const di = args.indexOf("--dir");
  const dir = di >= 0 ? path.resolve(args[di + 1]) : path.join(studio, "..", "collection");
  const code = await sharedDrawing();
  const stale = [];
  for (const f of PAGES) {
    const file = path.join(dir, f);
    const html = fs.readFileSync(file, "utf8");
    const next = syncPage(html, code);
    if (next === html) continue;
    stale.push(f);
    if (!check) fs.writeFileSync(file, next);
  }
  if (check && stale.length) {
    console.error(`Out of sync with the studio drawing code: ${stale.join(", ")}.\nRun: node scripts/sync-collection.mjs`);
    process.exit(1);
  }
  console.log(stale.length ? `Updated ${stale.join(", ")}` : "Collection pages are in sync.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
