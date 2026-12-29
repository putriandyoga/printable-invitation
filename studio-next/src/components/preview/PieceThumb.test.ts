import { describe, expect, it } from "vitest";
import type { Project } from "@/themes/types";
import { thumbKey } from "./PieceThumb";

const base: Project = {
  id: "x", themeId: "hydrangea", lang: "en", updatedAt: "t1", events: [], photos: [], texts: {},
  pieces: { invitation: { inOrder: false, options: { stock: "mist" } }, menu: { inOrder: true, options: {} } },
};

describe("thumbKey", () => {
  it("ignores the save stamp, the piece's own tick and every other piece", () => {
    const k = thumbKey(base, "invitation");
    expect(thumbKey({ ...base, updatedAt: "t2" }, "invitation")).toBe(k);
    expect(thumbKey({ ...base, pieces: { ...base.pieces, invitation: { inOrder: true, options: { stock: "mist" } } } }, "invitation")).toBe(k);
    expect(thumbKey({ ...base, pieces: { ...base.pieces, menu: { inOrder: false, options: { stock: "ivory" } } } }, "invitation")).toBe(k);
  });

  it("changes with the piece's own options and with the couple", () => {
    const k = thumbKey(base, "invitation");
    expect(thumbKey({ ...base, pieces: { ...base.pieces, invitation: { inOrder: false, options: { stock: "navy" } } } }, "invitation")).not.toBe(k);
    expect(thumbKey({ ...base, lang: "id" }, "invitation")).not.toBe(k);
    expect(thumbKey({ ...base, photos: ["a.jpg"] }, "invitation")).not.toBe(k);
  });
});
