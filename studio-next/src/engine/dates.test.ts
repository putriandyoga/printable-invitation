/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- ported from the old studio's node:test cases, which are untyped
import { test } from "vitest";
import assert from "node:assert/strict";
import { dateWords } from "./dates.js";

const pick = (o, ...k) => Object.fromEntries(k.map((x) => [x, o[x]]));

test("en formats", () => {
  assert.deepEqual(pick(dateWords("2027-01-17", "en"), "long", "short", "dots"),
    { long: "Sunday, 17 January 2027", short: "17 January 2027", dots: "17.01.2027" });
  const d = dateWords("2027-01-17", "en");
  assert.equal(d.words, "Sunday, the seventeenth of January, two thousand twenty-seven");
  assert.equal(d.dayWords, "Sunday, the seventeenth of January");
  assert.equal(d.yearWords, "two thousand twenty-seven");
  assert.deepEqual(pick(d, "dayName", "month", "year", "day"),
    { dayName: "Sunday", month: "January", year: 2027, day: 17 });
});

test("id formats", () => {
  const d = dateWords("2027-01-17", "id");
  assert.equal(d.long, "Minggu, 17 Januari 2027");
  assert.equal(d.words, "Minggu, tujuh belas Januari dua ribu dua puluh tujuh");
  assert.equal(d.dayWords, "Minggu, tujuh belas Januari");
  assert.equal(d.yearWords, "dua ribu dua puluh tujuh");
});

test("id number words", () => {
  const w = (iso) => dateWords(iso, "id").dayWords;
  assert.equal(w("2027-03-01"), "Senin, satu Maret");
  assert.equal(w("2027-03-10"), "Rabu, sepuluh Maret");
  assert.equal(w("2027-03-11"), "Kamis, sebelas Maret");
  assert.equal(w("2027-03-12"), "Jumat, dua belas Maret");
  assert.equal(w("2027-03-20"), "Sabtu, dua puluh Maret");
  assert.equal(w("2027-03-31"), "Rabu, tiga puluh satu Maret");
  assert.equal(dateWords("2000-01-01", "id").yearWords, "dua ribu");
  assert.equal(dateWords("2011-01-01", "id").yearWords, "dua ribu sebelas");
});

test("invalid", () => {
  assert.equal(dateWords("2027-02-29", "en"), null);
  assert.equal(dateWords("", "en"), null);
  assert.equal(dateWords("nope", "id"), null);
});
