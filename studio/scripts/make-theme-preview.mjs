// Builds themes/sunflower/preview.png from the real keepsake-set piece: the invitation card,
// a bookmark and the RSVP card on a linen background with soft shadows. The composition is
// rendered in Chromium with the theme fonts loaded (an <img> SVG cannot load web fonts) at 2x.
// Run: node studio/scripts/make-theme-preview.mjs
import fs from "node:fs/promises";
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { loadThemes } from "../server/themes.js";
import { defaultProject, resolveTexts } from "../shared/project.js";

const themesDir = fileURLToPath(new URL("../themes", import.meta.url));
const themeDir = fileURLToPath(new URL("../themes/sunflower/", import.meta.url));
const out = themeDir + "preview.png";
const { themes } = await loadThemes(themesDir);
const theme = themes.find((t) => t.id === "sunflower");
const piece = theme.pieces.find((p) => p.id === "keepsake-set");

const project = defaultProject({ themeId: "sunflower", lang: "en", bride: "Putri", groom: "Yoga" });
project.events = project.events.map((e) => ({ ...e, date: "2027-01-17", start: e.type === "akad" ? "07.00" : "08.00", venue: "Kediaman Keluarga Mempelai Wanita" }));
project.rsvpBy = "2027-01-03";
const texts = resolveTexts(theme.texts, "en", {});
const items = piece.options.find((o) => o.key === "counts").items;
const KEEP = ["invitation", "bookmark", "rsvp"];
const counts = Object.fromEntries(items.map((i) => [i.key, KEEP.includes(i.key) ? 1 : 0]));
const { pages } = piece.render({
  project, texts, options: { counts, margin: true, cut: false },
  paper: { id: "a4", w: 210, h: 297 }, lang: "en", theme, assetUrl: (f) => f,
});
const svg = pages[0].svg;

// split the sheet into its shared <defs> and the top-level piece groups
const defsEnd = svg.indexOf("</defs>") + "</defs>".length;
const defs = svg.slice(svg.indexOf("<defs>"), defsEnd);
const body = svg.slice(defsEnd, svg.lastIndexOf("</svg>"));
const groups = [];
for (let i = 0; i < body.length;) {
  let depth = 0, j = i;
  const tag = /<(\/?)g\b[^>]*?(\/?)>/g;
  tag.lastIndex = i;
  for (let m; (m = tag.exec(body)); ) {
    if (m[1]) depth--; else if (!m[2]) depth++;
    if (depth === 0) { j = tag.lastIndex; break; }
  }
  groups.push(body.slice(i, j));
  i = j;
}
const strip = (g) => g.replace(/^<g transform="[^"]*">/, "<g>"); // placement comes from us
if (groups.length !== 3) throw new Error("expected 3 pieces, got " + groups.length);
const [bookmark, invitation, rsvp] = groups.map((g) => ({ g: strip(g) }));

const place = (g, x, y, s, rot) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" filter="url(#lift)">` + g.g + "</g>";

const W = 600, H = 400;
const doc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
${defs}
<defs>
<filter id="lift" x="-10%" y="-10%" width="125%" height="125%"><feDropShadow dx="0" dy="1" stdDeviation="1.4" flood-color="#3a2a22" flood-opacity=".3"/></filter>
<radialGradient id="bgLinen" cx=".5" cy=".45" r=".8"><stop offset="0" stop-color="#EDE4D3"/><stop offset="1" stop-color="#DDD0BA"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#bgLinen)"/>
${place(bookmark, 64, 52, 1.75, -4)}
${place(invitation, 160, 38, 1.85, 0)}
${place(rsvp, 408, 150, 1.45, 5)}
</svg>
`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0}svg{display:block}</style>${doc}`);
  let css = await fs.readFile(themeDir + "fonts.css", "utf8");
  for (const [, file] of [...css.matchAll(/url\("(fonts\/[^"]+)"\)/g)]) {
    const b64 = (await fs.readFile(themeDir + file)).toString("base64");
    css = css.replace(`url("${file}")`, `url(data:font/woff2;base64,${b64})`);
  }
  await page.addStyleTag({ content: css });
  await page.evaluate(() => Promise.all(["Cormorant Garamond", "Pinyon Script"].map((f) => document.fonts.load(`16px "${f}"`))));
  await page.evaluate(() => document.fonts.ready);
  await page.locator("svg").first().screenshot({ path: out });
} finally {
  await browser.close();
}
console.log("wrote", out, ((await fs.stat(out)).size / 1024).toFixed(0) + " KB");
