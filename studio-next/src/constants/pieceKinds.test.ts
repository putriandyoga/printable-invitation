import { describe, expect, it } from "vitest";
import { listThemes } from "@/themes/registry";
import { kindBadge } from "./pieceKinds";

describe("kindBadge", () => {
  it("is left out when the piece's name already says its kind", () => {
    expect(kindBadge({ name: "Invitation", kind: "invitation" })).toBeNull();
    expect(kindBadge({ name: "Invitation, flat cards", kind: "invitation" })).toBeNull();
    expect(kindBadge({ name: "Menu cards", kind: "menu" })).toBeNull();
    expect(kindBadge({ name: "Thank-you cards", kind: "thank-you" })).toBeNull();
    expect(kindBadge({ name: "Brochure", kind: "brochure" })).toBeNull();
  });

  it("shows the kind when the name doesn't say it", () => {
    expect(kindBadge({ name: "Keepsake set", kind: "extra" })).toBe("Extra");
    expect(kindBadge({ name: "Invitation, folded", kind: "extra" })).toBe("Extra");
    // a word that only starts the same is not the kind
    expect(kindBadge({ name: "Menus and more", kind: "menu" })).toBe("Menu");
  });

  it("never repeats a name in any theme", () => {
    for (const theme of listThemes()) {
      for (const piece of theme.pieces) {
        const badge = kindBadge(piece);
        if (badge) expect(piece.name.toLowerCase().startsWith(badge.toLowerCase())).toBe(false);
      }
    }
  });
});
