// Builds themes/sunflower/preview.svg from the real keepsake-set piece: the invitation card,
// a bookmark and the RSVP card on a linen background with soft shadows.
// Run: node studio/scripts/make-theme-preview.mjs
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadThemes } from "../server/themes.js";
import { defaultProject, resolveTexts } from "../shared/project.js";

const themesDir = fileURLToPath(new URL("../themes", import.meta.url));
const out = fileURLToPath(new URL("../themes/sunflower/preview.svg", import.meta.url));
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
const size = (g) => ({ w: 0, h: 0, g: strip(g) });
if (groups.length !== 3) throw new Error("expected 3 pieces, got " + groups.length);
const [bookmark, invitation, rsvp] = groups.map(size);

// piece sizes in mm: bookmark 50x180, invitation 127x178; rsvp measured below
const rsvpBox = (/translate\(([\d.]+) ([\d.]+)\)/.exec(groups[2]) || []);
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
await fs.writeFile(out, doc);
console.log("wrote", out, (doc.length / 1024).toFixed(0) + " KB", "rsvp", rsvpBox[0]);
