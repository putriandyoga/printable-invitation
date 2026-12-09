import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadThemes, pieceWarnings, publicTheme } from "../server/themes.js";
import { defaultProject } from "../shared/project.js";

const dir = fileURLToPath(new URL("./fixtures/themes", import.meta.url));

function projectWith(types, lang) {
  const p = defaultProject({ themeId: "mini", lang, bride: "Putri", groom: "Yoga" });
  p.events = types.map((type) => ({ id: type, type, name: type, date: "", start: "", end: "", venue: "", address: "", mapUrl: "", qr: "" }));
  return p;
}

test("loadThemes loads mini and reports broken", async () => {
  const { themes, errors } = await loadThemes(dir);
  assert.equal(themes.length, 1);
  assert.equal(themes[0].id, "mini");
  assert.equal(themes[0].pieces.length, 2);
  assert.equal(themes[0].pieces[0].id, "card");
  assert.equal(themes[0].texts.en.greeting, "Join us");
  assert.deepEqual(errors, ["broken: piece 'nope' not found"]);
});

test("loadThemes on a missing dir", async () => {
  const { themes, errors } = await loadThemes(dir + "-absent");
  assert.deepEqual(themes, []);
  assert.deepEqual(errors, []);
});

test("piece renders with texts", async () => {
  const { themes } = await loadThemes(dir);
  const card = themes[0].pieces[0];
  const p = projectWith(["resepsi"], "en");
  const out = card.render({ project: p, texts: themes[0].texts.en, options: {}, paper: card.papers[0], lang: "en", theme: themes[0], assetUrl: (f) => f });
  assert.equal(out.pages[0].svg, "<text>Join us Putri</text>");
});

test("pieceWarnings", async () => {
  const { themes } = await loadThemes(dir);
  const card = themes[0].pieces[0];
  assert.deepEqual(pieceWarnings(card, projectWith(["akad", "resepsi"], "id")), [
    "Card supports resepsi only events; this couple has akad and resepsi",
    "Card isn't available in Indonesian yet",
  ]);
  assert.deepEqual(pieceWarnings(card, projectWith(["resepsi"], "en")), []);
  assert.deepEqual(pieceWarnings(card, projectWith(["resepsi"], "id")), ["Card isn't available in Indonesian yet"]);
});

test("publicTheme is JSON-safe", async () => {
  const { themes } = await loadThemes(dir);
  const pub = publicTheme(themes[0]);
  assert.deepEqual(JSON.parse(JSON.stringify(pub)), pub);
  assert.equal(pub.texts, undefined);
  assert.deepEqual(pub.pieces[0], {
    id: "card", name: "Card", papers: [{ id: "a5", w: 148, h: 210 }],
    supports: { events: ["resepsi"], langs: ["en"] }, bleed: true,
    stocks: ["white"], options: [], textKeys: ["greeting"],
  });
  assert.equal(pub.id, "mini");
  assert.equal(pub.preview, "preview.svg");
});
