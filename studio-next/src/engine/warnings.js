// Pure ES module: usable from Node and the browser.
// What a piece can't do for this project, in plain words. The server adds these to an export;
// the project screen shows the same list above the preview.
import { eventCombo } from "./events.js";

const COMBO_WORDS = { "akad+resepsi": "akad and resepsi", resepsi: "resepsi only" };
const LANG_NAMES = { id: "Indonesian", en: "English" };

export function pieceWarnings(piece, project) {
  const out = [];
  const supports = piece.supports || {};
  if (Array.isArray(supports.events) && !supports.events.includes(eventCombo(project.events))) {
    const list = supports.events.map((c) => COMBO_WORDS[c] || c).join(" and ");
    const couple = (project.events || []).map((e) => e.type).join(" and ");
    out.push(`${piece.name} supports ${list} events; this couple has ${couple || "no events yet"}`);
  }
  if (Array.isArray(supports.langs) && !supports.langs.includes(project.lang)) {
    out.push(`${piece.name} isn't available in ${LANG_NAMES[project.lang] || project.lang} yet`);
  }
  return out;
}
