// Node-only: loads theme folders (theme.json, texts.js, pieces/*.js).
import { readdir, readFile, access } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { eventCombo } from "../shared/events.js";

const exists = (p) => access(p).then(() => true, () => false);
const load = async (file) => (await import(pathToFileURL(file).href)).default;

function validPiece(p) {
  return !!p && typeof p.id === "string" && p.id && typeof p.name === "string" && p.name &&
    Array.isArray(p.papers) && p.papers.length > 0 && typeof p.render === "function";
}

export async function loadThemes(themesDir) {
  const themes = [];
  const errors = [];
  let folders = [];
  try {
    folders = (await readdir(themesDir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  } catch {
    return { themes, errors };
  }
  for (const folder of folders) {
    const root = join(themesDir, folder);
    const manifestFile = join(root, "theme.json");
    if (!(await exists(manifestFile))) continue;
    let manifest;
    try {
      manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    } catch {
      errors.push(`${folder}: theme.json can't be read`);
      continue;
    }
    let texts = {};
    const textsFile = join(root, "texts.js");
    try {
      if (await exists(textsFile)) texts = (await load(textsFile)) || {};
    } catch (e) {
      errors.push(`${folder}: texts.js can't be loaded (${e.message})`);
      continue;
    }
    const pieces = [];
    let ok = true;
    for (const pieceId of manifest.pieces || []) {
      const file = join(root, "pieces", `${pieceId}.js`);
      if (!(await exists(file))) {
        errors.push(`${folder}: piece '${pieceId}' not found`);
        ok = false;
        break;
      }
      let piece;
      try {
        piece = await load(file);
      } catch (e) {
        errors.push(`${folder}: piece '${pieceId}' can't be loaded (${e.message})`);
        ok = false;
        break;
      }
      if (!validPiece(piece)) {
        errors.push(`${folder}: piece '${pieceId}' is invalid`);
        ok = false;
        break;
      }
      pieces.push(piece);
    }
    if (!ok) continue;
    themes.push({ ...manifest, id: manifest.id || folder, dir: root, texts, pieces });
  }
  return { themes, errors };
}

const COMBO_WORDS = { "akad+resepsi": "akad and resepsi", resepsi: "resepsi only" };
const LANG_NAMES = { id: "Indonesian", en: "English" };

export function pieceWarnings(piece, project) {
  const out = [];
  const supports = piece.supports || {};
  if (Array.isArray(supports.events) && !supports.events.includes(eventCombo(project.events))) {
    const list = supports.events.map((c) => COMBO_WORDS[c] || c).join(" and ");
    const couple = (project.events || []).map((e) => e.type).join(" and ");
    out.push(`${piece.name} supports ${list} events; this couple has ${couple}`);
  }
  if (Array.isArray(supports.langs) && !supports.langs.includes(project.lang)) {
    out.push(`${piece.name} isn't available in ${LANG_NAMES[project.lang] || project.lang} yet`);
  }
  return out;
}

export function publicTheme(theme) {
  const { texts, pieces, dir, ...manifest } = theme;
  return {
    ...manifest,
    pieces: pieces.map((p) => ({
      id: p.id, name: p.name, papers: p.papers, supports: p.supports, bleed: p.bleed,
      stocks: p.stocks, options: p.options, textKeys: p.textKeys,
    })),
  };
}
