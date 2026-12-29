// Terracotta Boho: its accent is too pale for small capitals, and Sacramento's titles take their
// own width estimate. The checks those two choices need.
import { describe, expect, it } from "vitest";
import { fontOf, luminance, toneFor } from "@/engine/core/tokens.js";
import { styleOf } from "@/engine/core/layout.js";
import { textWidth } from "@/engine/core/fitText.js";
import { getTheme } from "../registry";

const theme = getTheme("boho")!;
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("Terracotta Boho", () => {
  it("prints on sand by default, with white and terracotta stocks", () => {
    expect(theme.tokens!.palette.paper).toBe("#F3E6D8");
    expect(theme.stocks.map((s) => s.id)).toEqual(["sand", "white", "terracotta"]);
  });

  it("keeps small labels, kickers and text legible on every stock", () => {
    for (const s of theme.tokens!.stocks) {
      const t = toneFor(theme.tokens, s.id);
      expect(s.labelColor, s.id).toBeTruthy();
      expect(contrast(t.label, t.paper), `${s.id} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.muted, t.paper), `${s.id} kicker`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, t.paper), `${s.id} ink`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.names, t.paper), `${s.id} names`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("estimates titles wider than short script lines, both in Sacramento", () => {
    const tokens = theme.tokens!;
    const title = styleOf(tokens, "title");
    const script = styleOf(tokens, "script");
    // the title font role, which defaults to the script (fonts.title is left out)
    expect(title.font).toBe("title");
    expect(fontOf(tokens, title.font)).toBe(tokens.fonts.script);
    const at = (font: string) => textWidth("Menu", { size: 10, font, metrics: tokens.metrics });
    // "Menu" prints about 0.65 em wide (the swash of the M); the title estimate must cover it
    expect(at(title.font)).toBeGreaterThanOrEqual(4 * 10 * 0.65);
    expect(at(script.font)).toBeLessThan(at(title.font));
  });
});
