/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- ported from the old studio's node:test cases, which are untyped
import { test } from "vitest";
import assert from "node:assert/strict";
import { defaultProject, normalizeProject, resolveTexts, slugFor, ProjectError } from "./project.js";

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

test("normalizeProject migrates parents and fills the Plan 2 fields on a Plan 1 file", () => {
  const plan1 = {
    schema: 1, themeId: "sunflower", lang: "id",
    couple: { bride: { short: "Putri", parents: "Bapak Samsi" }, groom: { short: "Yoga", parents: "" } },
    events: [{ id: "akad", type: "akad", name: "Akad nikah", date: "", start: "07.00", end: "", venue: "", address: "", mapUrl: "", qr: "" }],
    religious: { bismillah: true },
  };
  const p = normalizeProject(plan1);
  assert.equal(p.couple.bride.father, "Bapak Samsi");
  assert.equal(p.couple.bride.mother, "");
  assert.equal("parents" in p.couple.bride, false);
  assert.equal("parents" in p.couple.groom, false);
  assert.equal(p.couple.groom.father, "");
  for (const who of ["bride", "groom"]) {
    assert.equal(p.couple[who].nickname, "");
    assert.equal(p.couple[who].nicknamePrefix, "");
  }
  assert.deepEqual(p.families, []);
  assert.deepEqual(p.religious, { bismillah: true, islamic: false });
  assert.equal(p.events[0].map, "");
  assert.equal(plan1.couple.bride.parents, "Bapak Samsi", "the input is not modified");
});

test("normalizeProject keeps father and mother when set, and drops parents", () => {
  const p = normalizeProject({ themeId: "x", couple: { bride: { father: "A", mother: "B", parents: "old" } } });
  assert.equal(p.couple.bride.father, "A");
  assert.equal(p.couple.bride.mother, "B");
  assert.equal("parents" in p.couple.bride, false);
});

test("normalizeProject cleans families and keeps an event's map", () => {
  assert.deepEqual(normalizeProject({ themeId: "x", families: "nope" }).families, []);
  assert.deepEqual(normalizeProject({ themeId: "x", families: ["A", 3, "B"] }).families, ["A", "B"]);
  assert.equal(normalizeProject({ themeId: "x", events: [{ id: "a", map: "m.png" }] }).events[0].map, "m.png");
});
