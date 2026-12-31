import { describe, expect, it } from "vitest";
import { makeFace, styleOf } from "./layout.js";
import { textWidth } from "./fitText.js";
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
    const f = face();
    f.stack(rows(5, 13), {});
    const open = f.boxes.filter((b) => b.w >= 100);
    const pinched = f.boxes.filter((b) => b.w < 100);
    const big = Math.max(...open.filter((b) => b.id !== "r0").map((b) => b.size));
    // a row in a corner's band prints at no less than 85 % of the rows in the open
    for (const b of pinched) expect(b.size, b.text).toBeGreaterThanOrEqual(0.85 * (b.id === "r0" ? 19 * (big / 13) : big) - 0.01);
    expect(big).toBeGreaterThanOrEqual(13 * 0.9 - 0.01);
  });
  it("does not shrink the whole stack a lot for a row it frees a little", () => {
    // with six rows the last one is free of the corner only once the stack is down to 74 %
    const f = face();
    f.stack(rows(6, 12), {});
    const open = f.boxes.filter((b) => b.w >= 100 && b.id !== "r0");
    for (const b of open) expect(b.size, b.text).toBe(12);
  });
});

// Lines wrap below 95 % of their size (fitText LINE_FLOOR); a stack short of room first lets them
// keep to one line down to 86 % again, before it shrinks its spaces and all its text.
describe("a stack short of room", () => {
  const env = { tokens: sunflowerTokens, art: sunflowerArt };
  const st = styleOf(sunflowerTokens, "body");
  const T = "Putri Sulung dari Bapak Samsi & Ibu Rusinah";
  const w = textWidth(T, { size: 3.6 * 0.9, font: st.font, metrics: sunflowerTokens.metrics, italic: !!st.italic, weight: st.weight });
  const rows = Array.from({ length: 8 }, () => ({ t: "text", text: T, style: "body", size: 3.6, maxLines: 2, w }));
  const stackIn = (h) => {
    const f = makeFace(env, { w: 150, h, warnings: [] });
    f.stack([{ t: "text", text: "Judul", style: "body", size: 3.6 }, ...rows], { top: 10, bottom: h - 10 });
    return f.boxes;
  };
  it("wraps its lines when there is room", () => {
    const b = stackIn(160);
    expect(b.filter((x) => x.text === T)).toHaveLength(0);
    expect(b.find((x) => x.text === "Judul").size).toBe(3.6);
  });
  it("keeps them to one line, a little smaller, before it shrinks the rest", () => {
    const b = stackIn(60);
    const lines = b.filter((x) => x.text === T);
    expect(lines).toHaveLength(8);
    for (const x of lines) expect(x.size).toBeGreaterThan(3.6 * 0.88);
    expect(b.find((x) => x.text === "Judul").size).toBe(3.6);
  });
});

// Long names fill their width at a size of their own, so the stack's k barely shrinks them: when
// it is short of room they give back some of that size first, before the title, the "&" and the
// date get smaller for them.
describe("a stack whose long names fill their width", () => {
  const env = { tokens: sunflowerTokens, art: sunflowerArt };
  const rows = () => [
    { t: "text", text: "Terima Kasih", style: "title", size: 13 },
    { t: "couple", bride: "Putri Nabella Ramadhani", groom: "Muhammad Yoga Adha Pratama Wicaksono", style: "names", size: 9, stacked: true, w: 60 },
    { t: "text", text: "17 · 01 · 2027", style: "body", size: 2.8 },
  ];
  const stackIn = (h) => {
    const f = makeFace(env, { w: 100, h, warnings: [] });
    f.stack(rows(), { top: 0, bottom: h });
    return f.boxes;
  };
  const height = (b) => Math.max(...b.map((x) => x.y + x.h)) - Math.min(...b.map((x) => x.y));
  it("shrinks the names before the rest", () => {
    const free = stackIn(200);
    const name = (b) => b.find((x) => x.id.startsWith("r1.") && x.id !== "r1.amp");
    expect(name(free).size).toBeLessThan(9 * 0.9);
    const b = stackIn(height(free) * 0.96);
    expect(b.find((x) => x.text === "Terima Kasih").size).toBe(13);
    expect(b.find((x) => x.text === "17 · 01 · 2027").size).toBe(2.8);
    expect(b.find((x) => x.id === "r1.amp").size).toBe(free.find((x) => x.id === "r1.amp").size);
    expect(name(b).size).toBeLessThan(name(free).size);
  });
});
