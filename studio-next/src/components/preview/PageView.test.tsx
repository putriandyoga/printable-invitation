import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sampleProject } from "@/engine/fixtures.js";
import { renderPages } from "@/engine/renderPages.js";
import { getTheme } from "@/themes/registry";
import PageView, { type DrawnPage } from "./PageView";

// Draws a piece's first page as the Pieces tab and the gallery do (jsdom loads no fonts).
async function draw(themeId: string, pieceId: string, edit?: (svg: string) => string): Promise<DrawnPage> {
  const theme = { ...getTheme(themeId)!, fontsHref: "" };
  const piece = theme.pieces.find((p) => p.id === pieceId)!;
  const project = { ...sampleProject({ lang: "en" }), id: "x", themeId, photos: [], photoMeta: {}, pieces: {} };
  const stage = document.createElement("div");
  const out = await renderPages(stage, { piece, project, theme, maxPages: 1, assetUrl: (f: string) => f });
  const node = stage.firstElementChild as HTMLElement;
  if (edit) node.innerHTML = edit(node.innerHTML);
  return { node, w: out.pages[0].w, h: out.pages[0].h };
}

// Every id a drawing uses (url(#id), href="#id"), and the element its own root finds for it.
function refsOf(root: ShadowRoot) {
  const svg = root.querySelector("svg")!;
  const ids = new Set<string>();
  for (const el of svg.querySelectorAll("*")) {
    for (const a of el.getAttributeNames()) {
      const v = el.getAttribute(a) ?? "";
      for (const m of v.matchAll(/url\(#([^)]+)\)/g)) ids.add(m[1]);
      if (/(^|:)href$/.test(a) && v.startsWith("#")) ids.add(v.slice(1));
    }
  }
  return [...ids].map((id) => ({ id, target: root.getElementById(id) }));
}

describe("PageView", () => {
  it("two themes' pieces in one document each keep their own pattern", async () => {
    const hydrangea = await draw("hydrangea", "save-the-date");
    const kawung = await draw("kawung", "save-the-date");
    render(
      <div>
        <PageView page={hydrangea} zoom="fit" label="Hydrangea" />
        <PageView page={kawung} zoom="fit" label="Kawung" />
      </div>,
    );
    for (const [page, theme] of [[hydrangea, "hydrangea"], [kawung, "kawung"]] as const) {
      const root = page.node.shadowRoot!;
      expect(root, theme).toBeTruthy();
      const refs = refsOf(root);
      expect(refs.some((r) => r.target?.localName === "pattern" && r.id.startsWith(`${theme}-`)), `${theme} fills with its own pattern`).toBe(true);
      for (const r of refs) expect(r.target && root.contains(r.target), `${theme} finds #${r.id} in its own drawing`).toBe(true);
    }
    // nothing of either drawing is left where the other could reach it
    expect(document.querySelectorAll("svg [id]")).toHaveLength(0);
  });

  it("the same pattern id in two themes' pieces still paints each with its own", async () => {
    // force a clash: both drawings name their pattern "tex"
    const rename = (from: RegExp) => (svg: string) => svg.replace(from, "tex");
    const a = await draw("hydrangea", "save-the-date", rename(/hydrangea-scatter-[a-z]+/g));
    const b = await draw("kawung", "save-the-date", rename(/kawung-grid-[a-z]+/g));
    render(
      <div>
        <PageView page={a} zoom="fit" />
        <PageView page={b} zoom="fit" />
      </div>,
    );
    const ta = a.node.shadowRoot!.getElementById("tex")!;
    const tb = b.node.shadowRoot!.getElementById("tex")!;
    expect(ta.localName).toBe("pattern");
    expect(tb.localName).toBe("pattern");
    expect(ta).not.toBe(tb);
    expect(ta.innerHTML).not.toBe(tb.innerHTML);
    expect(a.node.shadowRoot!.contains(ta) && b.node.shadowRoot!.contains(tb)).toBe(true);
  });
});
