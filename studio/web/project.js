// The project screen: one couple's details, the pieces of their order, a live preview and export.
// State lives in ctx.project; every edit calls ctx.changed(), which saves 600 ms after the last one.
import { api } from "/web/api.js";
import { renderDetails } from "/web/project/details.js";
import { renderPieces } from "/web/project/pieces.js";
import { initOutput } from "/web/project/output.js";

const $ = (id) => document.getElementById(id);
const SAVE_DELAY = 600;

const ctx = {
  id: new URLSearchParams(location.search).get("id") || "",
  project: null,
  themes: [],
  system: { ghostscript: null, platform: "" },
  themeTexts: {},
  pieceId: "",
  refresh: {},
};

ctx.theme = () => ctx.themes.find((t) => t.id === ctx.project.themeId) || null;
ctx.piece = () => {
  const t = ctx.theme();
  return (t && t.pieces.find((p) => p.id === ctx.pieceId)) || null;
};
// The stored settings of a piece; created on first write.
ctx.pieceEntry = (pieceId) => {
  if (!ctx.project.pieces[pieceId]) ctx.project.pieces[pieceId] = { inOrder: false, options: {} };
  const e = ctx.project.pieces[pieceId];
  if (!e.options || typeof e.options !== "object") e.options = {};
  return e;
};
ctx.paperOf = (piece) => {
  const own = ctx.project.pieces[piece.id] && ctx.project.pieces[piece.id].paper;
  if (piece.papers.some((p) => p.id === own)) return own;
  if (piece.papers.some((p) => p.id === piece.defaultPaper)) return piece.defaultPaper;
  return piece.papers.some((p) => p.id === "f4") ? "f4" : piece.papers[0].id;
};
ctx.coupleName = () => {
  const c = ctx.project.couple;
  return [c.bride.short, c.groom.short].map((s) => String(s || "").trim()).filter(Boolean).join(" & ") || "New couple";
};

async function loadThemeTexts() {
  const t = ctx.theme();
  ctx.themeTexts = {};
  if (!t) return;
  try {
    ctx.themeTexts = (await import(`/themes/${encodeURIComponent(t.id)}/texts.js`)).default || {};
  } catch {
    ctx.themeTexts = {};
  }
}
ctx.loadThemeTexts = loadThemeTexts;

/* ---------- save status ---------- */
function setStatus(text, isError = false) {
  const s = $("save-status");
  s.textContent = text;
  s.classList.toggle("is-error", isError);
  $("save-retry").hidden = !isError;
  s.parentElement.classList.toggle("has-error", isError);
}
const reasonOf = (message) => String(message || "Something went wrong").replace(/[.\s]+$/, "");

/* ---------- autosave: one PUT at a time, the latest state wins ---------- */
let timer = null;
let inFlight = false;
let again = false;
let idleWaiters = [];
// Every edit bumps version; savedVersion is the newest version a PUT has stored. Until they
// match, the edits live only in this page.
let version = 0;
let savedVersion = 0;
let lastError = "";

const busy = () => timer !== null || inFlight;
const dirty = () => version !== savedVersion;
ctx.isDirty = dirty;
function settleIdle() {
  if (busy()) return;
  const waiters = idleWaiters;
  idleWaiters = [];
  for (const w of waiters) w();
}

ctx.changed = () => {
  version++;
  setStatus("Saving…");
  clearTimeout(timer);
  timer = setTimeout(save, SAVE_DELAY);
};

async function save() {
  clearTimeout(timer);
  timer = null;
  if (inFlight) {
    again = true;
    return;
  }
  inFlight = true;
  setStatus("Saving…");
  let error = null;
  const sending = version;
  try {
    // api.put serialises the project before its first await, so later edits wait for the next PUT.
    // baseUpdatedAt is the updatedAt this page last loaded or saved: if the couple changed since
    // (another window, an archive), the server answers 409 and the edits stay here, unsaved.
    const out = await api.put(`/api/projects/${encodeURIComponent(ctx.id)}`, { ...ctx.project, baseUpdatedAt: ctx.project.updatedAt });
    ctx.project.updatedAt = out.updatedAt;
    savedVersion = Math.max(savedVersion, sending);
    lastError = "";
  } catch (e) {
    error = e.message;
    lastError = error;
  }
  inFlight = false;
  if (again) {
    again = false;
    save();
    return;
  }
  if (timer === null) {
    if (error) setStatus(`Not saved: ${reasonOf(error)}.`, true);
    else if (dirty()) save();
    else {
      setStatus("Saved");
      ctx.refresh.preview && ctx.refresh.preview();
    }
  }
  settleIdle();
}

// Saves now if anything is waiting or unsaved, and resolves once nothing is in flight.
// It resolves after a failed save too: check ctx.isDirty() afterwards.
ctx.flush = () => {
  if (timer !== null || (dirty() && !inFlight)) save();
  if (!busy()) return Promise.resolve();
  return new Promise((resolve) => idleWaiters.push(resolve));
};

// After a photo upload the server's photo list is the truth: take it before the next save,
// so a stale list here never overwrites it.
ctx.mergePhotos = async (added = []) => {
  await ctx.flush();
  let server = [];
  try {
    server = (await api.get(`/api/projects/${encodeURIComponent(ctx.id)}`)).photos || [];
  } catch {
    /* keep what we have; the added names are still merged below */
  }
  const all = [...server];
  for (const f of [...ctx.project.photos, ...added]) if (!all.includes(f)) all.push(f);
  ctx.project.photos = all;
  ctx.changed();
};

$("save-retry").addEventListener("click", () => save());

window.addEventListener("beforeunload", (e) => {
  if (!busy() && !dirty()) return;
  e.preventDefault();
  e.returnValue = "";
});

/* ---------- confirm dialog ---------- */
ctx.confirm = ({ title, body, ok }) => new Promise((resolve) => {
  const d = $("confirm-dialog");
  $("confirm-title").textContent = title;
  $("confirm-body").textContent = body;
  $("confirm-ok").textContent = ok;
  const done = (v) => {
    d.removeEventListener("close", onClose);
    resolve(v);
  };
  const onClose = () => done(d.returnValue === "ok");
  d.addEventListener("close", onClose);
  d.returnValue = "";
  d.showModal();
  $("confirm-cancel").focus();
});
$("confirm-cancel").addEventListener("click", () => $("confirm-dialog").close("cancel"));

ctx.refresh.names = () => {
  const name = ctx.coupleName();
  $("couple-name").textContent = name;
  document.title = `${name} · Print studio`;
};

// Leaving for the couples list waits for the last save; if it can't be saved, stay.
$("back").addEventListener("click", async (e) => {
  if (!busy() && !dirty()) return;
  e.preventDefault();
  await ctx.flush();
  if (!dirty()) {
    location.href = $("back").href;
    return;
  }
  setStatus(`Not saved: ${reasonOf(lastError)}. Your changes are still here — try again when the studio is running.`, true);
});

async function main() {
  if (!ctx.id) throw new Error("No couple chosen. Go back to the couples list.");
  const [project, themes, system] = await Promise.all([
    api.get(`/api/projects/${encodeURIComponent(ctx.id)}`),
    api.get("/api/themes"),
    api.get("/api/system").catch(() => ({ ghostscript: null, platform: "" })),
  ]);
  ctx.project = project;
  ctx.themes = themes;
  ctx.system = system;
  await loadThemeTexts();
  const theme = ctx.theme();
  const wanted = new URLSearchParams(location.search).get("piece");
  ctx.pieceId = theme && theme.pieces.length ? (theme.pieces.some((p) => p.id === wanted) ? wanted : theme.pieces[0].id) : "";

  ctx.refresh.names();
  renderDetails(ctx, $("details"));
  renderPieces(ctx, $("pieces"));
  initOutput(ctx, $("output"));
  $("layout").hidden = false;
  setStatus("Saved");
  ctx.refresh.output();
}

main().catch((e) => {
  $("load-error").textContent = e.message;
  $("load-error").hidden = false;
  setStatus("");
});
