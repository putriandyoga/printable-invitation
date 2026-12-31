import { describe, expect, it } from "vitest";
import type { Project } from "@/themes/types";
import { drawKey } from "./drawKey";

const base: Project = {
  id: "x", themeId: "hydrangea", lang: "en", updatedAt: "t1", events: [], photos: [], texts: {},
  pieces: { invitation: { inOrder: false, options: { stock: "mist" } }, menu: { inOrder: true, options: {} } },
};

describe("drawKey", () => {
  it("ignores the save stamp, the piece's own tick and every other piece", () => {
    const k = drawKey(base, "invitation");
    expect(drawKey({ ...base, updatedAt: "t2" }, "invitation")).toBe(k);
    expect(drawKey({ ...base, pieces: { ...base.pieces, invitation: { inOrder: true, options: { stock: "mist" } } } }, "invitation")).toBe(k);
    expect(drawKey({ ...base, pieces: { ...base.pieces, menu: { inOrder: false, options: { stock: "ivory" } } } }, "invitation")).toBe(k);
  });

  it("changes with the piece's own options and with the couple", () => {
    const k = drawKey(base, "invitation");
    expect(drawKey({ ...base, pieces: { ...base.pieces, invitation: { inOrder: false, options: { stock: "navy" } } } }, "invitation")).not.toBe(k);
    expect(drawKey({ ...base, lang: "id" }, "invitation")).not.toBe(k);
    expect(drawKey({ ...base, photos: ["a.jpg"] }, "invitation")).not.toBe(k);
  });
});

describe("sameThumb", () => {
  it("skips a thumbnail's render when only a tick or another piece changed", async () => {
    const { sameThumb } = await import("./PieceThumb");
    const piece = { id: "invitation" } as never;
    const theme = {} as never;
    const ticked = { ...base, updatedAt: "t2", pieces: { ...base.pieces, invitation: { inOrder: true, options: { stock: "mist" } } } };
    expect(sameThumb({ piece, theme, project: base }, { piece, theme, project: ticked })).toBe(true);
    const navy = { ...base, pieces: { ...base.pieces, invitation: { inOrder: false, options: { stock: "navy" } } } };
    expect(sameThumb({ piece, theme, project: base }, { piece, theme, project: navy })).toBe(false);
  });
});

describe("drawKey, first tick", () => {
  it("reads a piece with no entry yet as the same as its first tick", () => {
    const none = { ...base, pieces: {} };
    expect(drawKey({ ...none, pieces: { invitation: { inOrder: true, options: {} } } }, "invitation")).toBe(drawKey(none, "invitation"));
  });
});
