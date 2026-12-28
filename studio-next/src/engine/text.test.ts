/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- ported from the old studio's node:test cases, which are untyped
import { test } from "vitest";
import assert from "node:assert/strict";
import { fill, textVars, escHtml } from "./text.js";
import { defaultProject } from "./project.js";

function couple(date = "2027-01-17") {
  const p = defaultProject({ themeId: "mini", lang: "id", bride: "Putri", groom: "Yoga" });
  p.couple.bride.full = "Putri Nabella";
  p.couple.groom.full = "Muhammad Yoga Adha Pratama";
  p.events = p.events.map((e) => ({ ...e, date }));
  return p;
}

test("fill replaces known names and leaves unknown ones", () => {
  const vars = textVars(couple(), "id");
  assert.equal(fill("Untuk {bride} & {groom}", vars), "Untuk Putri & Yoga");
  assert.equal(fill("{x} and {bride}", vars), "{x} and Putri");
  assert.equal(fill("{constructor}", vars), "{constructor}");
  assert.equal(fill("", vars), "");
});

test("textVars gives names, dates and initials", () => {
  const id = textVars(couple(), "id");
  assert.equal(id.bride, "Putri");
  assert.equal(id.GROOM, "YOGA");
  assert.equal(id.brideFull, "Putri Nabella");
  assert.equal(id.groomFull, "Muhammad Yoga Adha Pratama");
  assert.equal(id.DATE_ID, "17 JANUARI 2027");
  assert.equal(id.DATE_EN, "17 JANUARY 2027");
  assert.equal(id.dateId, "17 Januari 2027");
  assert.equal(id.dateEn, "17 January 2027");
  assert.equal(id.date, "17 Januari 2027");
  assert.equal(id.DATE, "17 JANUARI 2027");
  assert.equal(id.dots, "17 · 01 · 2027");
  assert.equal(id.dayDate, "Minggu, 17 Januari 2027");
  assert.equal(id.initials, "P & Y");
  const en = textVars(couple(), "en");
  assert.equal(en.date, "17 January 2027");
  assert.equal(en.dayDate, "Sunday, 17 January 2027");
});

test("textVars with no date gives empty date vars", () => {
  const v = textVars(couple(""), "id");
  for (const k of ["date", "dateId", "dateEn", "DATE", "DATE_ID", "DATE_EN", "dayDate", "dots"]) assert.equal(v[k], "", k);
});

test("escHtml escapes markup characters", () => {
  assert.equal(escHtml(`<img src=x onerror="a">&'`), "&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;");
  assert.equal(escHtml(null), "");
});
