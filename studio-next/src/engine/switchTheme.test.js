import { describe, expect, test } from "vitest";
import { getTheme } from "@/themes/registry";
import { switchTheme } from "./switchTheme.js";

// A hand-made target theme: pieces only declare kinds (no core piece set is needed here).
const kawung = {
  id: "kawung",
  name: "Kawung",
  pieces: [
    { id: "kawung-invitation", name: "Invitation", kind: "invitation", papers: [{ id: "a5" }, { id: "f4" }], options: [{ key: "variant", type: "choice", default: "a", choices: ["a", "b"] }] },
    { id: "kawung-guest-book", name: "Guest book", kind: "guest-book", papers: [{ id: "a5" }], options: [{ key: "style", type: "choice", default: "new", choices: [{ value: "new", label: "New" }, { value: "minimalist", label: "Minimalist" }] }, { key: "pages", type: "number", default: 10, min: 1, max: 20 }] },
    { id: "kawung-menu", name: "Menu", kind: "menu", papers: [{ id: "a5" }], options: [] },
  ],
};
const sunflower = getTheme("sunflower");
const base = () => ({
  themeId: "sunflower",
  hiddenEvents: [{ id: "akad" }],
  texts: { "invitation.title": "Hi" },
  pieces: {
    "invitation-flat": { inOrder: true, options: { variant: "b", leftover: 1 }, paper: "f4" },
    "keepsake-props": { inOrder: true, options: {} },
    "guest-book": { inOrder: true, options: { style: "journal", pages: 12 } },
    "wish-cards": { inOrder: false, options: {} },
  },
});

describe("switchTheme", () => {
  test("maps ticked pieces by kind, drops extras and lists them", () => {
    const { project, dropped } = switchTheme(base(), sunflower, kawung);
    expect(project.themeId).toBe("kawung");
    expect(project.pieces["kawung-invitation"].inOrder).toBe(true);
    expect(project.pieces["kawung-invitation"].paper).toBe("f4");
    expect(project.pieces["keepsake-props"]).toBeUndefined();
    expect(dropped).toEqual(expect.arrayContaining([{ pieceId: "keepsake-props", name: sunflower.pieces.find((p) => p.id === "keepsake-props").name }]));
    // wish-cards was not ticked: nothing to report
    expect(dropped.some((d) => d.pieceId === "wish-cards")).toBe(false);
  });

  test("resets options the target does not have", () => {
    const { project, reset } = switchTheme(base(), sunflower, kawung);
    expect(project.pieces["kawung-guest-book"].options).toEqual({ pages: 12 });
    expect(reset).toEqual(expect.arrayContaining([{ pieceId: "kawung-guest-book", option: "style" }]));
    expect(project.pieces["kawung-invitation"].options).toEqual({ variant: "b" });
    expect(reset).toContainEqual({ pieceId: "kawung-invitation", option: "leftover" });
  });

  test("pushes the old theme onto themeHistory and keeps hiddenEvents, texts and the input", () => {
    const input = { ...base(), themeHistory: ["x"] };
    const frozen = JSON.stringify(input);
    const { project } = switchTheme(input, sunflower, kawung);
    expect(project.themeHistory).toEqual(["x", "sunflower"]);
    expect(project.hiddenEvents).toEqual([{ id: "akad" }]);
    expect(project.texts).toEqual({ "invitation.title": "Hi" });
    expect(JSON.stringify(input)).toBe(frozen);
  });

  test("a paper the target piece lacks is reset", () => {
    const p = base();
    p.pieces["invitation-flat"].paper = "a3";
    const { project, reset } = switchTheme(p, sunflower, kawung);
    expect(project.pieces["kawung-invitation"].paper).toBeUndefined();
    expect(reset).toContainEqual({ pieceId: "kawung-invitation", option: "paper" });
  });

  test("keeps a list of photos for a photos option, and resets anything else", () => {
    const from = { id: "a", pieces: [{ id: "a-prints", kind: "photo-prints", options: [] }] };
    const to = { id: "b", pieces: [{ id: "b-prints", kind: "photo-prints", papers: [], options: [{ key: "photos", type: "photos", default: [] }] }] };
    const ok = switchTheme({ themeId: "a", pieces: { "a-prints": { inOrder: true, options: { photos: ["x.jpg", "y.jpg"] } } } }, from, to);
    expect(ok.project.pieces["b-prints"].options.photos).toEqual(["x.jpg", "y.jpg"]);
    const bad = switchTheme({ themeId: "a", pieces: { "a-prints": { inOrder: true, options: { photos: "x.jpg" } } } }, from, to);
    expect(bad.reset).toContainEqual({ pieceId: "b-prints", option: "photos" });
  });

  test("a ticked piece wins the only slot of its kind over an unticked one listed before it", () => {
    const from = {
      id: "two-invites",
      pieces: [
        { id: "inv-a", name: "Invitation A", kind: "invitation", papers: [], options: [] },
        { id: "inv-b", name: "Invitation B", kind: "invitation", papers: [], options: [] },
      ],
    };
    const input = { themeId: "two-invites", pieces: { "inv-a": { inOrder: false, options: {} }, "inv-b": { inOrder: true, options: { variant: "b" } } } };
    const { project, dropped, mapped } = switchTheme(input, from, kawung);
    expect(project.pieces["kawung-invitation"]).toEqual({ inOrder: true, options: { variant: "b" } });
    expect(dropped).toEqual([]);
    expect(mapped).toEqual([{ fromId: "inv-b", fromName: "Invitation B", toId: "kawung-invitation", toName: "Invitation" }]);
  });
});
