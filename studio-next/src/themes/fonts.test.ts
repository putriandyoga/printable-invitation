// Every text a theme's core pieces print, against the theme's fonts: the face it asks for exists
// in fonts.css (no weight the browser has to borrow from another face), and the theme's width
// tables (widths.js, scripts/font-widths.mjs) were measured for that family, style and weight.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { optionsWithDefaults } from "@/engine/options.js";
import { MEASURED, STYLE_CLASSES, rolesByFamily, styleClass, textStyles, familyOf } from "@/engine/core/fontWidths.js";
import { listThemes } from "./registry";

type Style = ReturnType<typeof textStyles>[number];
type Piece = { core?: boolean; options?: { key: string; type: string; default?: unknown; choices?: { value: unknown }[] }[]; papers: { id: string }[]; defaultPaper?: string; render: (a: unknown) => unknown };

const pub = path.join(import.meta.dirname, "..", "..", "public", "themes");

// The faces fonts.css declares: { family, italic, lo, hi } (a variable font spans lo..hi).
function facesOf(id: string) {
  const css = fs.readFileSync(path.join(pub, id, "fonts.css"), "utf8");
  return [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => {
    const block = m[1];
    const family = familyOf((/font-family:\s*([^;]+);/.exec(block) || [])[1]);
    const italic = /font-style:\s*italic/.test(block);
    const [lo, hi = lo] = ((/font-weight:\s*([^;]+);/.exec(block) || [])[1] || "400").trim().split(/\s+/).map(Number);
    return { family, italic, lo, hi };
  });
}

function variants(piece: Piece) {
  const list: Record<string, unknown>[] = [{}];
  for (const o of piece.options || []) {
    if (o.key === "stock") continue;
    if (o.type === "choice") for (const c of o.choices || []) if (c.value !== o.default) list.push({ [o.key]: c.value });
    if (o.type === "bool") list.push({ [o.key]: !o.default });
  }
  return list;
}

// The text styles every core piece prints, in every layout and option, with the long names.
async function printed(theme: ReturnType<typeof listThemes>[number]) {
  const project = sampleProject({ lang: "id", longNames: true, islamic: true, bismillah: true, map: "map.png", qr: "qr.png" });
  const out = new Map<string, Style>();
  for (const piece of (theme.pieces as unknown as Piece[]).filter((p) => p.core)) {
    for (const v of variants(piece)) {
      const paper = piece.papers.find((p) => p.id === piece.defaultPaper) || piece.papers[0];
      const res = (await piece.render({
        project: { ...project, photos: ["a.jpg"] }, texts: resolveTexts(theme.texts, "id", {}), options: optionsWithDefaults(piece, v),
        paper, lang: "id", theme, assetUrl: (f: string) => `/files/x/${f}`,
      })) as { pages: { svg?: string }[] };
      for (const page of res.pages) for (const st of textStyles(page.svg || "")) out.set([st.family, st.italic, st.weight].join("|"), st);
    }
  }
  return [...out.values()];
}

describe.each(listThemes().map((t) => [t.id, t] as const))("%s's fonts", (id, theme) => {
  const fonts = theme.tokens!.fonts as Record<string, string>;
  const roles = rolesByFamily(fonts);
  const own = (st: Style) => !!roles[st.family];

  it("print every text in a weight and style fonts.css declares", async () => {
    const faces = facesOf(id);
    const missing = (await printed(theme)).filter(own).filter((st) =>
      !faces.some((f) => f.family === st.family && f.italic === st.italic && st.weight >= f.lo && st.weight <= f.hi));
    expect(missing.map((st) => `${st.family} ${st.weight}${st.italic ? " italic" : ""}`)).toEqual([]);
  });

  it("estimate every text with widths measured for its family, style and weight", async () => {
    const file = path.join(import.meta.dirname, id, "widths.js");
    expect(fs.existsSync(file), "run bun scripts/font-widths.mjs " + id).toBe(true);
    const widths = (await import(/* @vite-ignore */ file)).default as Record<string, { family: string } & Record<string, { weights: number[]; widths: Record<string, string> }>>;
    for (const [role, stack] of Object.entries(fonts)) {
      if (role === "title" && familyOf(stack) === familyOf(fonts.script)) continue;
      expect(widths[role]?.family, `widths.${role} is for another font: run bun scripts/font-widths.mjs ${id}`).toBe(familyOf(stack));
      for (const cls of STYLE_CLASSES) {
        const s = widths[role][cls];
        if (!s) continue;
        // every measured character has a width
        expect([...MEASURED].filter((c) => !Object.values(s.widths).join("").includes(c)), `${role} ${cls}`).toEqual([]);
      }
    }
    const unmeasured = (await printed(theme)).filter(own).flatMap((st) => roles[st.family].map((role) => {
      const s = widths[role]?.[styleClass(st.italic, st.weight)];
      return s && s.weights.includes(st.weight) ? "" : `${role} (${st.family}) ${st.weight}${st.italic ? " italic" : ""}`;
    })).filter(Boolean);
    expect(unmeasured, `run bun scripts/font-widths.mjs ${id}`).toEqual([]);
  });

  // a font that classes a glyph as a mark prints it with no width, on top of the letter beside it
  // (Dancing Script's "·"): fonts.css then draws that character from another face of the family
  it("prints the dots and the punctuation a couple can type with a width of their own", async () => {
    const widths = (await import(/* @vite-ignore */ path.join(import.meta.dirname, id, "widths.js"))).default as Record<string, Record<string, { widths?: Record<string, string> }>>;
    const thin = [];
    for (const [role, r] of Object.entries(widths)) {
      for (const [cls, s] of Object.entries(r)) {
        if (!s || typeof s !== "object" || !s.widths) continue;
        for (const ch of "·.,:;-–'") {
          const at = Object.entries(s.widths).find(([, list]) => list.includes(ch));
          if (at && Number(at[0]) < 0.08) thin.push(`${role} ${cls} "${ch}" ${at[0]} em`);
        }
      }
    }
    expect(thin).toEqual([]);
  });
});
