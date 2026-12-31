import { describe, expect, it } from "vitest";
import { getTheme, listThemes } from "@/themes/registry";
import { describeExport } from "./exportName";

const sunflower = getTheme("sunflower")!.pieces;
const all = listThemes().flatMap((t) => t.pieces);

describe("describeExport", () => {
  it("names the piece and the paper in plain words", () => {
    expect(describeExport("brochure-a4-landscape-20261231-1014.pdf", all)).toBe("Brochure, A4 landscape");
    expect(describeExport("voting-poster-a2-20270117-0800-bleed-cmyk.pdf", sunflower)).toBe("Voting poster, A2");
    expect(describeExport("thank-you-a4-20261231-1017-bleed.pdf", all)).toBe("Thank-you cards, A4");
  });

  it("takes the longest piece id the name starts with", () => {
    // "keepsake-props" and "keepsake-props-gold" are both Sunflower pieces
    expect(describeExport("keepsake-props-gold-a4-20270117-0800.pdf", sunflower)).toBe("Keepsake props, gold, A4");
    expect(describeExport("keepsake-props-a4-20270117-0800.pdf", sunflower)).toBe("Keepsake props, A4");
  });

  it("says when the size comes from the piece's options, and numbers a second file in the same minute", () => {
    expect(describeExport("welcome-banner-banner-20270117-0800.pdf", sunflower)).toBe("Welcome banner, its own size");
    expect(describeExport("menu-a4-landscape-20270117-0800-2-cmyk.pdf", all)).toBe("Menu cards, A4 landscape (2)");
  });

  it("gives up on a name the studio did not make", () => {
    expect(describeExport("a.pdf", all)).toBeNull();
    expect(describeExport("unknown-piece-a4-20270117-0800.pdf", all)).toBeNull();
  });
});
