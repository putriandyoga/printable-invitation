import { describe, expect, it } from "vitest";
import { paperLabel, paperName } from "./paper";

describe("paperName", () => {
  it("writes a paper size in capitals and the rest as words", () => {
    expect(paperName({ id: "a4" })).toBe("A4");
    expect(paperName({ id: "f4-landscape" })).toBe("F4 landscape");
    expect(paperName({ id: "a4-portrait", name: "A4 portrait" })).toBe("A4 portrait");
  });

  it("doesn't shout a word that isn't a paper size", () => {
    expect(paperLabel({ id: "banner", w: 760, h: 1010 })).toBe("Banner, 760 × 1010 mm");
  });
});
