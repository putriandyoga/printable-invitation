import { describe, expect, it } from "vitest";
import { makeFace } from "./layout.js";
import sunflowerArt, { tokens as sunflowerTokens } from "@/themes/sunflower/core-art.js";

// face.stack beside large corners (the welcome banner without a photo has 52 mm squares at the
// top left and bottom right): a row the stack pushes into a corner's band must not collapse there.
describe("a stack beside large corners", () => {
  const env = { tokens: sunflowerTokens, art: sunflowerArt };
  const face = () => makeFace(env, { w: 150, h: 212, corners: { tl: 52, br: 52 }, warnings: [] });
  const rows = (n, size) => [
    { t: "text", text: "Selamat Datang", style: "title", size: 19, maxLines: 2, w: 120 },
    ...Array.from({ length: n }, (_, i) => [{ t: "space", h: 4 }, { t: "text", text: `NAMA BARIS KE ${i + 1}`, style: "names", size, maxLines: 2, w: 112 }]).flat(),
  ];
  it("shrinks the whole stack a little rather than one row a lot", () => {
    for (const [n, size] of [[5, 13], [6, 12]]) {
      const f = face();
      f.stack(rows(n, size), {});
      const open = f.boxes.filter((b) => b.w >= 100);
      const pinched = f.boxes.filter((b) => b.w < 100);
      // a row in a corner's band prints at no less than 85 % of the rows in the open
      const big = Math.max(...open.filter((b) => b.id !== "r0").map((b) => b.size));
      for (const b of pinched) expect(b.size, `${n} rows: ${b.text}`).toBeGreaterThanOrEqual(0.85 * (b.id === "r0" ? 19 * (big / size) : big) - 0.01);
    }
  });
});
