// Scaffolds a theme that already passes every check, ready to be drawn over.
//   bun scripts/new-theme.mjs <id> "<Name>"
// Writes src/themes/<id>/{theme.ts,core-art.js,texts.js} and public/themes/<id>/{fonts.css,fonts/,
// preview.png}, and adds the theme to src/themes/registry.ts. See src/themes/README.md.
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FAMILIES = ["Playfair Display", "Cormorant Garamond", "DM Sans", "Dancing Script"];
const IMPORTS = "// new-theme:imports";
const THEMES = "// new-theme:themes";

const camel = (id) => id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

const themeTs = (id, name) => `import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: ${JSON.stringify(id)},
  name: ${JSON.stringify(name)},
  description: "Describe the look in one sentence",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/${id}/fonts.css",
  preview: "/themes/${id}/preview.png",
  displayFont: tokens.fonts.script,
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces(${JSON.stringify(id)}, tokens, art) as PieceModule[],
};

export default theme;
`;

const coreArt = (id, name) => `// Pure ES module: usable from Node and the browser.
// ${name.replace(/[\r\n]/g, " ")}: tokens and art for the core pieces. These are placeholders: give the theme its
// own palette, fonts and drawings (src/themes/README.md has the contract).
import { withArtDefaults } from "../../engine/core/makeCorePieces.js";

const r = (n) => Math.round(n * 100) / 100;

export const tokens = {
  palette: {
    paper: "#FBF8F2",
    ink: "#3D3A36",
    names: "#2C2926",
    accent: "#8C6D4F",
    accent2: "#C9BBA6",
    muted: "#6B6257",
    line: "#B7A88F",
  },
  fonts: {
    display: "Playfair Display, Georgia, serif",
    serif: "Cormorant Garamond, Georgia, serif",
    sans: "DM Sans, system-ui, sans-serif",
    script: "Dancing Script, cursive",
    // title: "Great Vibes, cursive",   // optional: the large titles (defaults to script)
  },
  card: "rect",
  stocks: [
    { id: "cream", label: "Cream card", color: "#FBF8F2" },
    { id: "charcoal", label: "Charcoal card", color: "#2E2B28", ink: "#F3EDE2", names: "#F3EDE2", accent: "#D2B48C", accent2: "#8C7B66", muted: "#CFC3AF", line: "#8C7B66" },
  ],
};

// Methods left out (frame, divider, monogram...) fall back to plain lines: withArtDefaults.
const art = {
  // Two quarter circles and a dot, inside the size x size square at the corner.
  corner(w, h, size, which, o) {
    const x = which === "tr" || which === "br" ? w : 0;
    const y = which === "bl" || which === "br" ? h : 0;
    const sx = x ? -1 : 1;
    const sy = y ? -1 : 1;
    const arc = (k) => \`M\${r(size * k)} 0A\${r(size * k)} \${r(size * k)} 0 0 1 0 \${r(size * k)}\`;
    return \`<g transform="translate(\${r(x)} \${r(y)}) scale(\${sx} \${sy})">\` +
      \`<path d="\${arc(0.9)}\${arc(0.7)}" fill="none" stroke="\${o.line}" stroke-width=".35"/>\` +
      \`<circle cx="\${r(size * 0.3)}" cy="\${r(size * 0.3)}" r="\${r(size * 0.07)}" fill="\${o.accent}"/></g>\`;
  },
  // A small four-point star.
  motif(cx, cy, size, o) {
    const a = size / 2;
    const b = size / 10;
    return \`<path d="M\${r(cx)} \${r(cy - a)}Q\${r(cx + b)} \${r(cy - b)} \${r(cx + a)} \${r(cy)}Q\${r(cx + b)} \${r(cy + b)} \${r(cx)} \${r(cy + a)}\` +
      \`Q\${r(cx - b)} \${r(cy + b)} \${r(cx - a)} \${r(cy)}Q\${r(cx - b)} \${r(cy - b)} \${r(cx)} \${r(cy - a)}Z" fill="\${o.accent}"/>\`;
  },
};

export default withArtDefaults(art);
`;

const textsJs = `// Pure ES module: usable from Node and the browser.
// This theme's own wording: any core.* key of src/engine/core/texts.js given here wins over the default.
export default { id: {}, en: {} };
`;

// The @font-face blocks of the placeholder families, taken from Sunflower's fonts.css.
async function placeholderFonts(root, dir) {
  const from = path.join(root, "public", "themes", "sunflower");
  const css = await fs.readFile(path.join(from, "fonts.css"), "utf8");
  const blocks = (css.match(/(?:\/\*[^*]*\*\/\s*)?@font-face\s*\{[^}]*\}/g) || [])
    .filter((b) => FAMILIES.some((f) => b.includes(`font-family: "${f}"`)));
  await fs.mkdir(path.join(dir, "fonts"), { recursive: true });
  for (const [, url] of blocks.join("\n").matchAll(/url\("([^"]+)"\)/g)) {
    await fs.copyFile(path.join(from, url), path.join(dir, url));
  }
  await fs.copyFile(path.join(from, "fonts", "OFL.txt"), path.join(dir, "fonts", "OFL.txt"));
  const note = `/* Placeholder fonts (${FAMILIES.join(", ")}), SIL Open Font License 1.1, see fonts/OFL.txt. Local copies: no network at run time. */`;
  await fs.writeFile(path.join(dir, "fonts.css"), `${note}\n${blocks.join("\n")}\n`);
}

// Adds the theme to the registry above its marker comments. Returns the two lines, and whether
// they were added.
async function register(root, id) {
  const file = path.join(root, "src", "themes", "registry.ts");
  const name = `${camel(id)}Theme`;
  const lines = [`import ${name} from "./${id}/theme";`, `  ${name},`];
  const src = await fs.readFile(file, "utf8");
  if (!src.includes(IMPORTS) || !src.includes(THEMES)) return { lines, registered: false };
  const next = src
    .replace(new RegExp(`^${IMPORTS}`, "m"), () => `${lines[0]}\n${IMPORTS}`)
    .replace(new RegExp(`^[ \\t]*${THEMES}`, "m"), (m) => `${lines[1]}\n${m}`);
  await fs.writeFile(file, next);
  return { lines, registered: true };
}

export async function createTheme(root, id, name) {
  // words of lower-case letters and digits, one dash between them: camel(id) is then a JS name
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id || "") || id.length < 2 || id.length > 31) {
    throw new Error(`Theme id must be 2-31 lower-case letters and digits, words joined by single dashes, got "${id}"`);
  }
  if (!String(name || "").trim()) throw new Error("Give the theme a name");
  const src = path.join(root, "src", "themes", id);
  const pub = path.join(root, "public", "themes", id);
  if (existsSync(src) || existsSync(pub)) throw new Error(`The theme ${id} already exists`);
  // checked before anything is written: two ids can give one import name (demo-2, demo2)
  const registry = await fs.readFile(path.join(root, "src", "themes", "registry.ts"), "utf8");
  if (new RegExp(`\\b${camel(id)}Theme\\b`).test(registry)) {
    throw new Error(`Pick another id: registry.ts already uses the name ${camel(id)}Theme`);
  }
  try {
    await fs.mkdir(src, { recursive: true });
    await fs.writeFile(path.join(src, "theme.ts"), themeTs(id, name.trim()));
    await fs.writeFile(path.join(src, "core-art.js"), coreArt(id, name.trim()));
    await fs.writeFile(path.join(src, "texts.js"), textsJs);
    await placeholderFonts(root, pub);
    // a blank card until theme-sheet.mjs draws the real preview
    await sharp({ create: { width: 800, height: 533, channels: 3, background: "#FBF8F2" } }).png().toFile(path.join(pub, "preview.png"));
    return await register(root, id);
  } catch (e) {
    // both folders were new (checked above): take them away, so a retry doesn't find half a theme
    await Promise.all([src, pub].map((dir) => fs.rm(dir, { recursive: true, force: true })));
    throw e;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [id, name] = process.argv.slice(2);
  try {
    const { lines, registered } = await createTheme(APP, id, name);
    console.log(`Created src/themes/${id} and public/themes/${id}.`);
    console.log(registered ? `Added to src/themes/registry.ts:\n${lines.join("\n")}` : `Add to src/themes/registry.ts (the import, and the entry in THEMES):\n${lines.join("\n")}`);
    console.log(`Next: draw src/themes/${id}/core-art.js, then run bun scripts/theme-sheet.mjs ${id}`);
  } catch (e) {
    console.error(e.message);
    console.error('Usage: bun scripts/new-theme.mjs <id> "<Name>"');
    process.exit(1);
  }
}
