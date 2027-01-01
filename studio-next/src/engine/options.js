// Pure ES module: usable from Node and the browser.
// A piece's option values and paper, resolved the same way for the live preview and the export
// (ported from the old studio's web/project/pieces.js optionValue and web/project.js paperOf).

// A choice is a plain value or { value, label }.
export const choiceValue = (c) => (c !== null && typeof c === "object" ? c.value : c);
export const choiceLabel = (c) => (c !== null && typeof c === "object" ? (c.label ?? String(c.value)) : String(c));

const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);

// The stored settings of a piece, or an empty entry when there are none yet.
export function pieceEntry(project, pieceId) {
  const e = project && isPlain(project.pieces) ? project.pieces[pieceId] : undefined;
  if (!isPlain(e)) return { inOrder: false, options: {} };
  return { ...e, inOrder: !!e.inOrder, options: isPlain(e.options) ? e.options : {} };
}

// An option's value: the project's own, else the per-style default (defaultBy), else the plain default.
// `options` is the piece's option list, so defaultBy can read the other option's current value.
export function optionValue(opt, options, own) {
  if (!opt || !opt.key) return undefined;
  if (own && opt.key in own) {
    const v = own[opt.key];
    // a number past what the other option now allows (rows of a style with fewer) shows its cap
    if (opt.type === "number" && opt.maxBy && Number.isFinite(Number(v))) return Math.min(Number(v), optionMax(opt, options, own));
    return v;
  }
  const by = opt.defaultBy;
  if (by && by.values) {
    const sel = optionValue((options || []).find((o) => o.key === by.option), options, own);
    if (sel in by.values) return by.values[sel];
  }
  return opt.default;
}

// A number option's largest value: per the other option's value (maxBy, e.g. the rows a guest-book
// style's cards fit), else its plain max.
export function optionMax(opt, options, own) {
  const by = opt && opt.maxBy;
  if (by && by.values) {
    const sel = optionValue((options || []).find((o) => o.key === by.option), options, own);
    if (sel in by.values) return by.values[sel];
  }
  return opt ? opt.max : undefined;
}

// counts: the option's defaults with the project's own numbers on top.
export function countsValue(opt, own) {
  const mine = own && isPlain(own[opt.key]) ? own[opt.key] : {};
  return { ...(isPlain(opt.default) ? opt.default : {}), ...mine };
}

// Every declared option with its value, plus any other key the project stored (kept as is).
export function optionsWithDefaults(piece, own) {
  const given = isPlain(own) ? own : {};
  const list = (piece && piece.options) || [];
  const out = { ...given };
  for (const opt of list) {
    if (!opt || !opt.key) continue;
    out[opt.key] = opt.type === "counts" ? countsValue(opt, given) : optionValue(opt, list, given);
  }
  return out;
}

// The paper id a piece prints on: the project's choice if the piece has it, else the piece's
// default, else F4, else its first paper.
export function paperOf(piece, project) {
  const papers = (piece && piece.papers) || [];
  const own = pieceEntry(project, piece && piece.id).paper;
  if (papers.some((p) => p.id === own)) return own;
  if (papers.some((p) => p.id === piece.defaultPaper)) return piece.defaultPaper;
  if (papers.some((p) => p.id === "f4")) return "f4";
  return papers.length ? papers[0].id : "";
}

// Why a piece prints without the studio's bleed, to finish "<name> is …" (pieces with bleed: false).
export function noBleedReason(piece) {
  return (piece && typeof piece.noBleed === "string" && piece.noBleed) || "printed several to a sheet";
}

/** The export's note for a piece made without the bleed that was asked for. */
export function noBleedNote(piece) {
  return `${piece.name} is ${noBleedReason(piece)}, so it was exported without bleed.`;
}

// The sheet a piece really prints on with these options: what its sheetFor gives (the paper turned
// when the white margin for home printers turns it), else the paper itself.
export function sheetOf(piece, paper, options) {
  if (!paper || typeof piece.sheetFor !== "function") return paper;
  return piece.sheetFor(paper, options || {}) || paper;
}
