// Left panel, second half: the theme's pieces with "In this order" ticks, then the selected
// piece's paper, options and texts.
import { resolveTexts } from "/shared/project.js";
import { el, chips, checkbox, field, section, uid } from "/web/project/dom.js";

const TEXT_LABELS = {
  schedule: "Order of the day (time | event | note)",
  menu: "Menu (course | dish)",
  promises: "Promises (first line | second line)",
  quote: "Quote (one line per row)",
  loveStory: "Our love story",
  venueMap: "Street names on the map (up to 4)",
};

/* ---------- texts: rows are lines, columns are separated by " | " ---------- */
export function shapeOf(def) {
  if (typeof def === "string") return { kind: "text" };
  if (Array.isArray(def) && def.length && Array.isArray(def[0])) return { kind: "rows", cols: def[0].length };
  return { kind: "lines" };
}
export function toText(v) {
  if (v === undefined || v === null) return "";
  if (Array.isArray(v)) return v.map((r) => (Array.isArray(r) ? r.join(" | ") : String(r))).join("\n");
  return String(v);
}
// undefined means "no override: use the theme's wording"
export function fromText(s, shape) {
  if (!s.trim()) return undefined;
  if (shape.kind === "text") return s;
  const lines = s.replace(/\r/g, "").split("\n");
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (shape.kind === "rows") return lines.filter((l) => l.trim()).map((l) => l.split("|").map((c) => c.trim()));
  return lines.map((l) => l.trim());
}
function labelFor(key, shape) {
  if (TEXT_LABELS[key]) return TEXT_LABELS[key];
  const words = key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  const name = words.charAt(0).toUpperCase() + words.slice(1);
  if (shape.kind === "rows") return `${name} (${shape.cols} columns, separated by |)`;
  if (shape.kind === "lines") return `${name} (one line per row)`;
  return name;
}
const shortName = (label) => label.replace(/\s*\(.*$/, "").toLowerCase();

function textsSection(ctx, piece) {
  const keys = piece.textKeys || [];
  if (!keys.length) return null;
  const defaults = resolveTexts(ctx.themeTexts, ctx.project.lang, {});
  const editors = keys.map((key) => {
    const def = defaults[key];
    const shape = shapeOf(def);
    const label = labelFor(key, shape);
    const placeholder = toText(def);
    const value = toText(ctx.project.texts[key]);
    const lineCount = Math.max(placeholder.split("\n").length, value.split("\n").length);
    const areaId = uid("text");
    const hintId = uid("hint");
    const area = el("textarea", {
      id: areaId, rows: String(Math.max(2, Math.min(8, lineCount))),
      placeholder: placeholder || undefined, spellcheck: "false", "aria-describedby": hintId,
    });
    area.value = value;
    const reset = el("button", { type: "button", class: "btn small", "aria-label": `Reset ${shortName(label)}`, disabled: !(key in ctx.project.texts) }, "Reset");
    const update = () => {
      const v = fromText(area.value, shape);
      if (v === undefined) delete ctx.project.texts[key];
      else ctx.project.texts[key] = v;
      reset.disabled = !(key in ctx.project.texts);
      ctx.changed();
    };
    area.addEventListener("input", update);
    reset.addEventListener("click", () => {
      area.value = "";
      update();
      area.focus();
    });
    const hint = placeholder ? "Empty uses the theme's wording, shown in grey." : "Empty leaves these out.";
    return el("div", { class: "text-editor" },
      el("label", { class: "field-label", for: areaId }, label),
      area,
      el("div", { class: "text-actions" }, el("span", { class: "hint", id: hintId }, hint), reset));
  });
  const s = section("Texts", ...editors);
  s.classList.add("texts");
  return s;
}

/* ---------- options ---------- */
function stepper(label, value, onChange, note) {
  const id = uid("count");
  const input = el("input", { type: "number", id, min: "0", max: "200", step: "1", value: String(value), inputmode: "numeric" });
  const setTo = (n) => {
    const v = Math.max(0, Math.min(200, Math.round(Number(n)) || 0));
    input.value = String(v);
    onChange(v);
  };
  input.addEventListener("change", () => setTo(input.value));
  return el("div", { class: "stepper" },
    el("label", { for: id }, label, note ? el("span", { class: "note" }, ` ${note}`) : null),
    el("div", { class: "stepper-controls" },
      el("button", { type: "button", class: "step", "aria-label": `Fewer: ${label}`, onclick: () => setTo(Number(input.value) - 1) }, "−"),
      input,
      el("button", { type: "button", class: "step", "aria-label": `More: ${label}`, onclick: () => setTo(Number(input.value) + 1) }, "+")));
}

const KIND_NOTES = { duplex: "(both sides)", full: "(whole sheet)" };

function countsEditor(ctx, piece, opt) {
  const entry = () => ctx.pieceEntry(piece.id);
  const own = (ctx.project.pieces[piece.id] && ctx.project.pieces[piece.id].options.counts) || {};
  const counts = { ...opt.default, ...own };
  const total = () => Object.values(counts).reduce((a, b) => a + (Number(b) || 0), 0);
  const summaryCount = el("span", { class: "muted-inline" }, `${total()} in all`);
  const groups = [];
  for (const it of opt.items || []) {
    let g = groups.find((x) => x.name === it.group);
    if (!g) groups.push((g = { name: it.group, items: [] }));
    g.items.push(it);
  }
  return el("details", { class: "counts" },
    el("summary", {}, opt.label, " ", summaryCount),
    ...groups.map((g) => el("fieldset", { class: "count-group" },
      el("legend", {}, g.name || "Pieces"),
      ...g.items.map((it) => stepper(it.label, counts[it.key] ?? it.default ?? 0, (v) => {
        counts[it.key] = v;
        entry().options.counts = { ...counts };
        summaryCount.textContent = `${total()} in all`;
        ctx.changed();
      }, KIND_NOTES[it.kind])))));
}

// A choice is a plain value or { value, label }.
export const choiceValue = (c) => (c !== null && typeof c === "object" ? c.value : c);
export const choiceLabel = (c) => (c !== null && typeof c === "object" ? (c.label ?? String(c.value)) : String(c));

// An option's value: the project's own, else the per-style default (defaultBy), else the plain default.
// `options` is the piece's option list, so defaultBy can read the other option's current value.
export function optionValue(opt, options, own) {
  if (opt.key in own) return own[opt.key];
  const by = opt.defaultBy;
  if (by && by.values) {
    const sel = optionValue(options.find((o) => o.key === by.option) || {}, options, own);
    if (sel in by.values) return by.values[sel];
  }
  return opt.default;
}

function optionsSection(ctx, piece) {
  const own = (ctx.project.pieces[piece.id] && ctx.project.pieces[piece.id].options) || {};
  const dependents = new Set((piece.options || []).filter((o) => o.defaultBy).map((o) => o.defaultBy.option));
  const set = (key) => (v) => {
    ctx.pieceEntry(piece.id).options[key] = v;
    ctx.changed();
    if (dependents.has(key)) ctx.refresh.pieces(); // shown defaults follow the choice
  };
  const paper = chips({
    legend: "Paper",
    value: ctx.paperOf(piece),
    options: piece.papers.map((p) => ({ value: p.id, label: `${p.id.toUpperCase()}, ${p.w} × ${p.h} mm` })),
    onChange: (v) => {
      ctx.pieceEntry(piece.id).paper = v;
      ctx.refresh.output();
      ctx.changed();
    },
  });
  const controls = (piece.options || []).map((opt) => {
    const value = optionValue(opt, piece.options, own);
    if (opt.type === "counts") return countsEditor(ctx, piece, opt);
    if (opt.type === "choice") {
      // choicesFrom "photos": the fixed choices, then each of the project's photos by file name
      const extra = opt.choicesFrom === "photos" ? ctx.project.photos.filter((f) => !(opt.choices || []).some((c) => choiceValue(c) === f)) : [];
      return chips({ legend: opt.label, value, options: [...(opt.choices || []), ...extra].map((c) => ({ value: choiceValue(c), label: choiceLabel(c) })), onChange: set(opt.key) });
    }
    if (opt.type === "bool") return checkbox({ label: opt.label, checked: !!value, onChange: set(opt.key) });
    if (opt.type === "number") {
      const input = el("input", { type: "number", value: String(value ?? ""), inputmode: "decimal" });
      input.addEventListener("input", () => {
        if (input.value === "" || !Number.isFinite(Number(input.value))) return;
        set(opt.key)(Number(input.value));
      });
      return field(opt.label, input);
    }
    if (opt.type === "text") {
      const input = el("input", { type: "text", value: String(value ?? "") });
      input.addEventListener("input", () => set(opt.key)(input.value));
      return field(opt.label, input);
    }
    return null;
  });
  return section(`${piece.name} options`, piece.paperFor ? null : paper, ...controls);
}

/* ---------- pieces list ---------- */
function piecesSection(ctx) {
  const theme = ctx.theme();
  const list = el("ul", { class: "piece-list" }, ...theme.pieces.map((p) => {
    const selected = p.id === ctx.pieceId;
    const inOrder = !!(ctx.project.pieces[p.id] && ctx.project.pieces[p.id].inOrder);
    const tick = el("input", { type: "checkbox", checked: inOrder });
    tick.addEventListener("change", () => {
      ctx.pieceEntry(p.id).inOrder = tick.checked;
      ctx.changed();
    });
    return el("li", { class: "piece" + (selected ? " is-selected" : "") },
      el("button", {
        type: "button", class: "piece-name", "aria-pressed": String(selected),
        onclick: () => {
          if (ctx.pieceId === p.id) return;
          ctx.pieceId = p.id;
          ctx.refresh.pieces();
          ctx.refresh.output();
          ctx.refresh.preview();
        },
      }, p.name),
      el("label", { class: "check" }, tick, el("span", {}, "In this order", el("span", { class: "visually-hidden" }, `: ${p.name}`))));
  }));
  // ticked pieces from another theme stay listed so nothing ordered is forgotten
  const missing = Object.entries(ctx.project.pieces)
    .filter(([id, e]) => e && e.inOrder && !theme.pieces.some((p) => p.id === id))
    .map(([id]) => {
      const other = ctx.themes.flatMap((t) => t.pieces).find((p) => p.id === id);
      return el("li", { class: "piece is-missing" },
        el("span", { class: "piece-name" }, other ? other.name : id),
        el("span", { class: "tag" }, `Not in ${theme.name}`));
    });
  if (missing.length) list.append(...missing);
  return section("Pieces", el("p", { class: "hint" }, "Choose a piece to preview it. Tick the ones this couple ordered."), list);
}

export function renderPieces(ctx, root) {
  const draw = () => {
    const theme = ctx.theme();
    const piece = ctx.piece();
    if (!theme) {
      root.replaceChildren(section("Pieces", el("p", { class: "error" }, `Theme ${ctx.project.themeId} isn't installed.`)));
      return;
    }
    root.replaceChildren(...[piecesSection(ctx), piece && optionsSection(ctx, piece), piece && textsSection(ctx, piece)].filter(Boolean));
  };
  ctx.refresh.pieces = draw;
  // a language change only swaps the texts' placeholders; redraw them in place
  ctx.refresh.texts = () => {
    const piece = ctx.piece();
    const old = root.querySelector(".panel-section.texts");
    const next = piece && textsSection(ctx, piece);
    if (old && next) old.replaceWith(next);
  };
  draw();
}
