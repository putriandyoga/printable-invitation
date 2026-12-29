// planExport with the core pieces of a theme that has no bespoke banner or brochure
// (Sunflower keeps its own banner, so a stand-in theme is registered here).
import { describe, expect, it, vi } from "vitest";

vi.mock("@/themes/registry", async () => {
  const { makeCorePieces } = await import("@/engine/core/makeCorePieces.js");
  const { default: art, tokens } = await import("@/themes/sunflower/core-art.js");
  const pieces = makeCorePieces("core-only", tokens, art);
  const theme = { id: "core-only", name: "Core only", pieces };
  return { getTheme: (id: string) => (id === "core-only" ? theme : undefined) };
});

import { sampleProject } from "@/engine/fixtures.js";
import { planExport } from "./export";

const project = (over: Record<string, unknown> = {}) => ({ ...sampleProject(), id: "a-b", themeId: "core-only", ...over }) as never;

describe("planExport with core pieces", () => {
  it("sizes the core banner from its options and never adds a second bleed", () => {
    const plan = planExport(project(), { pieceId: "welcome-banner", paperId: "banner", bleed: true });
    expect(plan.paper).toEqual({ id: "banner", w: 760, h: 1010 });
    expect(plan.bleed).toBe(false);
    const sized = project({ pieces: { "welcome-banner": { inOrder: true, options: { widthCm: 60, heightCm: 90, bleedMm: 3 } } } });
    expect(planExport(sized, { pieceId: "welcome-banner" }).paper).toEqual({ id: "banner", w: 606, h: 906 });
    expect(() => planExport(project(), { pieceId: "welcome-banner", paperId: "a4" })).toThrow(/can't be printed on paper a4/);
  });
  it("prints the brochure and the guest book with bleed, and refuses bleed on sheets of cards", () => {
    expect(planExport(project(), { pieceId: "brochure", bleed: true })).toMatchObject({ bleed: true, paper: { id: "a4-landscape", w: 297, h: 210 } });
    expect(planExport(project(), { pieceId: "guest-book", bleed: true }).bleed).toBe(true);
    for (const id of ["wish-cards", "photo-prints"]) expect(() => planExport(project(), { pieceId: id, bleed: true })).toThrow(/no bleed option/);
  });
  it("names the sheet as it really prints when the white margin turns it", () => {
    const plan = planExport(project(), { pieceId: "menu" });
    expect(plan.sheet).toEqual(plan.paper);
    const turned = project({ pieces: { menu: { inOrder: true, options: { homeMargin: true } } } });
    const t = planExport(turned, { pieceId: "menu" });
    // the print view still asks for the piece's paper; the file name and labels use the sheet
    expect(t.paper).toEqual({ id: "a4-landscape", w: 297, h: 210 });
    expect(t.sheet).toEqual({ id: "a4-portrait", name: "A4 portrait", w: 210, h: 297, turned: true });
    const std = planExport(project({ pieces: { "save-the-date": { inOrder: true, options: { homeMargin: true } } } }), { pieceId: "save-the-date" });
    expect(std.sheet.id).toBe("a4-landscape");
  });
});
