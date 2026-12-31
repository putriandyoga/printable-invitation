// Pure ES module: usable from Node and the browser.
// Moves a couple's order setup from one theme to another. Ticked pieces follow their `kind`;
// a piece of kind "extra" only follows when the target has one with the same id. Ticked pieces
// are matched before unticked ones. Options the target piece can't take are reset, and ticked
// pieces with no counterpart are dropped. The project is not mutated.
import { choiceValue } from "./options.js";

const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);

// Does the target option accept this stored value?
function accepts(opt, value) {
  switch (opt.type) {
    case "choice":
      // A photo choice holds a file name picked from the couple's photos.
      return opt.choicesFrom === "photos" ? typeof value === "string" || (opt.choices || []).some((c) => choiceValue(c) === value) : (opt.choices || []).some((c) => choiceValue(c) === value);
    case "bool":
      return typeof value === "boolean";
    case "number":
      return typeof value === "number" && Number.isFinite(value) && (opt.min === undefined || value >= opt.min) && (opt.max === undefined || value <= opt.max);
    case "text":
      return typeof value === "string";
    case "counts":
      return isPlain(value);
    case "photos":
      return Array.isArray(value) && value.every((v) => typeof v === "string");
    default:
      return false;
  }
}

export function switchTheme(project, fromTheme, toTheme) {
  const dropped = [];
  const reset = [];
  const mapped = [];
  const pieces = {};
  const taken = new Set();
  const own = isPlain(project.pieces) ? project.pieces : {};

  if (fromTheme.id !== toTheme.id) {
    // ticked pieces choose first, so an unticked one never takes the only slot of their kind
    const ticked = (p) => (isPlain(own[p.id]) && own[p.id].inOrder ? 0 : 1);
    const order = [...fromTheme.pieces].sort((a, b) => ticked(a) - ticked(b));
    for (const from of order) {
      const entry = own[from.id];
      if (!isPlain(entry)) continue;
      const free = (p) => !taken.has(p.id);
      const target =
        toTheme.pieces.find((p) => p.id === from.id && free(p)) ||
        (from.kind !== "extra" ? toTheme.pieces.find((p) => p.kind === from.kind && free(p)) : undefined);
      if (!target) {
        if (entry.inOrder) dropped.push({ pieceId: from.id, name: from.name });
        continue;
      }
      taken.add(target.id);
      const next = { ...entry, inOrder: !!entry.inOrder, options: {} };
      const given = isPlain(entry.options) ? entry.options : {};
      for (const [key, value] of Object.entries(given)) {
        const opt = (target.options || []).find((o) => o && o.key === key);
        if (opt && accepts(opt, value)) next.options[key] = value;
        else reset.push({ pieceId: target.id, option: key });
      }
      if (entry.paper !== undefined && !(target.papers || []).some((p) => p.id === entry.paper)) {
        delete next.paper;
        reset.push({ pieceId: target.id, option: "paper" });
      }
      pieces[target.id] = next;
      if (entry.inOrder) mapped.push({ fromId: from.id, fromName: from.name, toId: target.id, toName: target.name });
    }
  }

  const same = fromTheme.id === toTheme.id;
  return {
    project: same ? { ...project } : { ...project, themeId: toTheme.id, pieces, themeHistory: [...(Array.isArray(project.themeHistory) ? project.themeHistory : []), fromTheme.id] },
    dropped,
    reset,
    mapped,
  };
}
