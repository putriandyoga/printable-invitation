// Small DOM helpers for the project screen. User text only ever goes in through textContent
// or properties, never innerHTML.
const PROPS = new Set(["value", "checked", "disabled", "selected", "hidden", "indeterminate"]);

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (PROPS.has(k)) n[k] = v;
    else n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return n;
}

let counter = 0;
export const uid = (prefix) => `${prefix}-${++counter}`;

// <label class="field">Label <input></label>, with an optional hint tied to the input.
export function field(label, input, hint) {
  const kids = [el("span", { class: "field-label" }, label), input];
  if (hint) {
    const id = uid("hint");
    input.setAttribute("aria-describedby", id);
    kids.push(el("span", { class: "hint", id }, hint));
  }
  return el("label", { class: "field" }, ...kids);
}

export function textInput({ label, value = "", onInput, type = "text", placeholder, hint, inputmode }) {
  const input = el("input", { type, value: value || "", placeholder, autocomplete: "off", inputmode, spellcheck: type === "text" ? "false" : undefined });
  input.addEventListener("input", () => onInput(input.value));
  return field(label, input, hint);
}

export function textArea({ label, value = "", onInput, rows = 2, placeholder }) {
  const input = el("textarea", { rows: String(rows), placeholder, spellcheck: "false" });
  input.value = value || "";
  input.addEventListener("input", () => onInput(input.value));
  return field(label, input);
}

export function select({ label, value, options, onChange, hint }) {
  const s = el("select", {}, ...options.map((o) => el("option", { value: o.value, selected: o.value === value }, o.label)));
  s.value = value;
  s.addEventListener("change", () => onChange(s.value, s));
  return field(label, s, hint);
}

export function checkbox({ label, checked, onChange, disabled, hint }) {
  const input = el("input", { type: "checkbox", checked: !!checked, disabled: !!disabled });
  input.addEventListener("change", () => onChange(input.checked));
  const kids = [input, el("span", {}, label)];
  const wrap = el("label", { class: "check" + (disabled ? " is-disabled" : "") }, ...kids);
  if (!hint) return wrap;
  const id = uid("hint");
  input.setAttribute("aria-describedby", id);
  return el("div", { class: "check-wrap" }, wrap, el("span", { class: "hint", id }, hint));
}

// Radio buttons that look like chips. options: [{ value, label }]
export function chips({ legend, value, options, onChange }) {
  const name = uid("chips");
  return el("fieldset", { class: "chips" },
    el("legend", {}, legend),
    el("div", { class: "chip-row" }, ...options.map((o) =>
      el("label", { class: "chip" },
        el("input", {
          type: "radio", name, value: String(o.value), checked: String(o.value) === String(value),
          onchange: () => onChange(o.value),
        }),
        el("span", {}, o.label)))));
}

// Not labelled on purpose: a labelled <section> becomes a landmark, and a dozen of them is noise.
export const section = (title, ...kids) => el("section", { class: "panel-section" }, el("h2", {}, title), ...kids);
