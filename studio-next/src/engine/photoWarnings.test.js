import { describe, expect, it } from "vitest";
import { sampleProject } from "./fixtures.js";
import { MIN_DPI, effectiveDpi, photoWarnings } from "./photoWarnings.js";

const project = sampleProject({ qr: "qr.png", map: "map.png" });
const piece = { id: "keepsake-props", name: "Keepsake props" };
// a 40 mm square slot: 315 px make 200 dpi
const slot = { wMm: 40, hMm: 40, fit: "cover" };

describe("effectiveDpi", () => {
  it("cover crops to fill, so the tighter side decides; contain fits, so the looser side does", () => {
    expect(effectiveDpi({ width: 315, height: 315 }, slot)).toBeCloseTo(200.0, 0);
    // a 2:1 photo in a square slot, cropped: its 600 px height spans 40 mm
    expect(effectiveDpi({ width: 1200, height: 600 }, slot)).toBeCloseTo(381, 0);
    // letterboxed: its 1200 px width spans 40 mm
    expect(effectiveDpi({ width: 1200, height: 600 }, { ...slot, fit: "contain" })).toBeCloseTo(762, 0);
    // stretched: the side with fewer pixels per mm
    expect(effectiveDpi({ width: 1200, height: 600 }, { ...slot, fit: "fill" })).toBeCloseTo(381, 0);
    expect(effectiveDpi({ width: 0, height: 0 }, slot)).toBe(Infinity);
  });
});

describe("photoWarnings", () => {
  it("a missing file, and a photo under 200 dpi in its slot", () => {
    const out = photoWarnings(project, piece, {}, [
      { file: "gone.jpg", loaded: false, width: 0, height: 0, slots: [slot] },
      { file: "small.jpg", loaded: true, width: 300, height: 300, slots: [slot] },
      { file: "big.jpg", loaded: true, width: 3000, height: 2000, slots: [slot] },
    ]);
    expect(out).toEqual([
      "A photo didn't load: gone.jpg",
      `The photo small.jpg prints at about 190 dpi in its slot, under ${MIN_DPI} dpi, so it may look soft. Use a larger file.`,
    ]);
  });

  it("names the QR code and the map, and uses the largest slot a photo fills", () => {
    const out = photoWarnings(project, piece, {}, [
      { file: "qr.png", loaded: true, width: 100, height: 100, slots: [{ wMm: 24, hMm: 24, fit: "contain" }] },
      { file: "map.png", loaded: true, width: 1000, height: 500, slots: [{ wMm: 20, hMm: 10, fit: "cover" }, { wMm: 200, hMm: 100, fit: "cover" }] },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatch(/^The QR code qr\.png prints at about 105 dpi/);
    expect(out[1]).toMatch(/^The map map\.png prints at about 127 dpi/);
  });

  it("nothing measured, nothing to say; a photo with no visible slot is skipped", () => {
    expect(photoWarnings(project, piece, {})).toEqual([]);
    expect(photoWarnings(project, piece, {}, [{ file: "a.jpg", loaded: true, width: 10, height: 10, slots: [] }])).toEqual([]);
  });
});
