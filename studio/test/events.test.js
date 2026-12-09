import { test } from "node:test";
import assert from "node:assert/strict";
import { eventCombo, firstDate } from "../shared/events.js";

test("eventCombo", () => {
  assert.equal(eventCombo([{ type: "akad" }, { type: "resepsi" }]), "akad+resepsi");
  assert.equal(eventCombo([{ type: "resepsi" }, { type: "akad" }]), "akad+resepsi");
  assert.equal(eventCombo([{ type: "resepsi" }]), "resepsi");
  assert.equal(eventCombo([{ type: "pemberkatan" }, { type: "resepsi" }]), "other");
  assert.equal(eventCombo([]), "other");
  assert.equal(eventCombo(undefined), "other");
});

test("firstDate", () => {
  assert.equal(firstDate([{ date: "2027-01-18" }, { date: "2027-01-17" }]), "2027-01-17");
  assert.equal(firstDate([]), "");
  assert.equal(firstDate([{}, { date: "2027-01-18" }]), "2027-01-18");
});
