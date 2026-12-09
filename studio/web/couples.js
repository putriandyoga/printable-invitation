import { api } from "/web/api.js";
import { dateWords } from "/shared/dates.js";

const $ = (id) => document.getElementById(id);
let themes = [];
let projects = [];
let chosen = null;
let dupSource = null;

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}
function showError(node, message) {
  node.textContent = message || "";
  node.hidden = !message;
}

function renderList() {
  const showArchived = $("show-archived").checked;
  const rows = projects.filter((p) => showArchived || !p.archived);
  const list = $("list");
  list.replaceChildren();
  $("empty").hidden = projects.length > 0;
  $("all-archived").hidden = !(projects.length > 0 && rows.length === 0);
  for (const p of rows) {
    if (p.error) {
      // project.json can't be read: show it so it isn't lost from sight, but offer nothing to do with it
      list.append(el("li", { class: "row broken" }, el("p", { class: "names" }, `${p.id} can't be opened: ${p.error}`)));
      continue;
    }
    const theme = themes.find((t) => t.id === p.themeId);
    const when = p.firstDate ? dateWords(p.firstDate, "en") : null;
    const name = `${p.bride} & ${p.groom}`;
    list.append(
      el("li", { class: "row" + (p.archived ? " archived" : "") },
        el("div", { class: "who" },
          el("strong", { class: "names" }, name),
          p.archived ? el("span", { class: "tag" }, "Archived") : ""),
        el("div", { class: "meta" },
          el("span", {}, theme ? theme.name : p.themeId),
          el("span", {}, when ? when.short : "No date yet")),
        el("div", { class: "row-actions" },
          el("a", { class: "btn", href: `/web/project.html?id=${encodeURIComponent(p.id)}`, "aria-label": `Open ${name}` }, "Open"),
          el("button", { type: "button", class: "btn", "aria-label": `Duplicate ${name}`, onclick: () => openDuplicate(p) }, "Duplicate"),
          el("button", { type: "button", class: "btn", "aria-label": `${p.archived ? "Restore" : "Archive"} ${name}`, onclick: () => toggleArchive(p) }, p.archived ? "Restore" : "Archive"))));
  }
}

async function refresh() {
  try {
    projects = await api.get("/api/projects");
    showError($("list-error"), "");
  } catch (e) {
    showError($("list-error"), e.message);
  }
  renderList();
}

async function toggleArchive(p) {
  try {
    await api.post(`/api/projects/${p.id}/archive`, { archived: !p.archived });
  } catch (e) {
    showError($("list-error"), e.message);
    return;
  }
  await refresh();
}

/* New couple */
function setStep(n) {
  $("step-theme").hidden = n !== 1;
  $("step-couple").hidden = n !== 2;
  $("new-back").hidden = n !== 2;
  $("new-create").hidden = n !== 2;
  showError($("new-error"), "");
  if (n === 2) {
    $("chosen-theme").textContent = chosen.name;
    $("new-bride").focus();
  }
}
function renderGallery() {
  const g = $("gallery");
  g.replaceChildren();
  for (const t of themes) {
    g.append(
      el("button", { type: "button", class: "card", onclick: () => { chosen = t; setStep(2); } },
        el("img", { src: `/themes/${t.id}/${t.preview}`, alt: "", width: "600", height: "400" }),
        el("span", { class: "card-name" }, t.name),
        el("span", { class: "card-desc" }, t.description)));
  }
}
function openNew() {
  chosen = null;
  $("new-bride").value = "";
  $("new-groom").value = "";
  $("new-lang").value = "en";
  setStep(1);
  $("new-dialog").showModal();
}
$("new-back").addEventListener("click", () => setStep(1));
$("new-cancel").addEventListener("click", () => $("new-dialog").close());
$("new-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!chosen) return;
  const btn = $("new-create");
  btn.disabled = true;
  try {
    const p = await api.post("/api/projects", {
      themeId: chosen.id, lang: $("new-lang").value, bride: $("new-bride").value.trim(), groom: $("new-groom").value.trim(),
    });
    location.href = `/web/project.html?id=${encodeURIComponent(p.id)}`;
  } catch (err) {
    showError($("new-error"), err.message);
    btn.disabled = false;
  }
});

/* Duplicate */
function openDuplicate(p) {
  dupSource = p;
  $("dup-from").textContent = `Copy of ${p.bride} & ${p.groom}. Who is the new couple?`;
  $("dup-bride").value = "";
  $("dup-groom").value = "";
  showError($("dup-error"), "");
  $("dup-dialog").showModal();
  $("dup-bride").focus();
}
$("dup-cancel").addEventListener("click", () => $("dup-dialog").close());
$("dup-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("dup-create");
  if (btn.disabled) return;
  btn.disabled = true;
  try {
    await api.post(`/api/projects/${dupSource.id}/duplicate`, { bride: $("dup-bride").value.trim(), groom: $("dup-groom").value.trim() });
    $("dup-dialog").close();
    await refresh();
  } catch (err) {
    showError($("dup-error"), err.message);
  } finally {
    btn.disabled = false;
  }
});

for (const b of document.querySelectorAll("[data-new]")) b.addEventListener("click", openNew);
$("show-archived").addEventListener("change", renderList);

try {
  themes = await api.get("/api/themes");
  renderGallery();
} catch (e) {
  showError($("list-error"), e.message);
}
await refresh();
