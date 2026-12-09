import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultProject, normalizeProject, resolveTexts, slugFor, ProjectError } from "../shared/project.js";

test("slugFor", () => {
  assert.equal(slugFor("Putri", "Yoga", new Set()), "putri-yoga");
  assert.equal(slugFor("Putri", "Yoga", new Set(["putri-yoga"])), "putri-yoga-2");
  assert.equal(slugFor("Ni Luh Ayu", "Bagus", new Set()), "ni-luh-ayu-bagus");
  assert.equal(slugFor("Zoë", "Andrés", new Set()), "zoe-andres");
});

test("resolveTexts", () => {
  assert.deepEqual(resolveTexts({ en: { a: "A", b: "B" }, id: { a: "Aid" } }, "id", { b: "mine" }), { a: "Aid", b: "mine" });
});

test("normalizeProject", () => {
  const p = normalizeProject({ themeId: "sunflower" });
  assert.equal(p.events.length, 2);
  assert.deepEqual(p.pieces, {});
  assert.throws(() => normalizeProject({}), (e) => e instanceof ProjectError && e.message === "Project has no theme");
});

test("defaultProject events and unknown keys kept", () => {
  const p = defaultProject({ themeId: "t", lang: "en", bride: "Putri", groom: "Yoga" });
  assert.equal(p.events[0].start, "07.00");
  assert.equal(p.events[1].start, "08.00");
  assert.equal(p.couple.bride.short, "Putri");
  assert.equal(normalizeProject({ themeId: "t", extra: 1 }).extra, 1);
});

import { isSafeId, safeFileName } from "../server/paths.js";

test("reserved Windows names", () => {
  assert.equal(isSafeId("con"), false);
  assert.equal(isSafeId("COM1"), false);
  assert.equal(isSafeId("putri-yoga"), true);
  assert.equal(safeFileName("nul.txt.jpg"), "photo-nul.txt.jpg");
  assert.equal(safeFileName("a.jpg. . "), "a.jpg");
  assert.equal(safeFileName("..."), null);
  assert.equal(slugFor("Con", "", new Set()), "con-couple");
  assert.equal(isSafeId(slugFor("Nul", "", new Set())), true);
});
