// Right column: the selected piece's warnings, live preview and export.
import { api } from "/web/api.js";
import { renderInto } from "/web/print.js";
import { pieceWarnings } from "/shared/warnings.js";
import { el, checkbox } from "/web/project/dom.js";

const PREVIEW_DELAY = 250;

export function initOutput(ctx, root) {
  let bleed = false;
  let cmyk = false;
  let actualSize = false;
  let renderWarnings = [];
  let renderedFor = "";
  let sheets = null;
  let token = 0;
  let timer = null;
  let exporting = false;

  const title = el("h2", { id: "piece-title" });
  const meta = el("p", { class: "piece-meta" });
  const controls = el("div", { class: "export-controls" });
  const result = el("div", { class: "export-result", "aria-live": "polite" });
  const warnings = el("div", { class: "warnings", "aria-live": "polite" });
  const previewStatus = el("span", { class: "hint", role: "status" });
  const preview = el("div", { id: "preview", class: "preview fit" });
  const toolbar = el("div", { class: "preview-bar" },
    checkbox({
      label: "Preview at actual size", checked: false,
      onChange: (v) => { actualSize = v; fit(); },
    }),
    previewStatus);
  root.replaceChildren(el("header", { class: "output-head" }, title, meta), controls, result, warnings, toolbar, preview);

  const isWindows = ctx.system.platform === "win32" || /Windows/i.test(navigator.userAgent);
  const paperLabel = (piece) => ctx.paperOf(piece).toUpperCase();

  function drawMeta() {
    const piece = ctx.piece();
    title.textContent = piece ? piece.name : "No piece chosen";
    meta.textContent = piece
      ? [piece.paperFor ? "" : `${paperLabel(piece)} paper`, sheets === null ? "" : `${sheets} ${sheets === 1 ? "sheet" : "sheets"}`].filter(Boolean).join(", ")
      : "";
  }

  function drawWarnings() {
    const piece = ctx.piece();
    const list = piece ? [...pieceWarnings(piece, ctx.project), ...(renderedFor === piece.id ? renderWarnings : [])] : [];
    const unique = [...new Set(list)];
    warnings.replaceChildren(...(unique.length
      ? [el("h3", {}, "Check before printing"), el("ul", {}, ...unique.map((w) => el("li", {}, w)))]
      : []));
    warnings.hidden = unique.length === 0;
  }

  function drawControls() {
    const piece = ctx.piece();
    if (!piece) {
      controls.replaceChildren();
      return;
    }
    const theme = ctx.theme();
    if (!piece.bleed || piece.bleed === "own") bleed = false;
    if (!ctx.system.ghostscript) cmyk = false;
    const stocks = (piece.stocks || []).map((id) => theme.stocks.find((s) => s.id === id)).filter(Boolean);
    const exportBtn = el("button", { type: "button", class: "btn primary", id: "export-btn", disabled: exporting, onclick: doExport }, exporting ? "Exporting…" : "Export PDF");
    controls.replaceChildren(
      el("div", { class: "export-row" },
        exportBtn,
        piece.bleed === "own"
          ? el("p", { class: "hint own-bleed" }, "This banner has its own bleed")
          : checkbox({
            label: "Bleed 3 mm", checked: bleed, disabled: !piece.bleed,
            hint: piece.bleed ? "Adds 3 mm of bleed and crop marks." : `${piece.name} is printed several to a sheet, so it has no bleed.`,
            onChange: (v) => { bleed = v; ctx.refresh.preview(); },
          }),
        checkbox({
          label: "CMYK", checked: cmyk, disabled: !ctx.system.ghostscript,
          hint: ctx.system.ghostscript ? "Also saves a CMYK copy for the print shop." : "Install Ghostscript to export CMYK",
          onChange: (v) => { cmyk = v; },
        })),
      stocks.length
        ? el("p", { class: "stocks" }, "Print on: ", ...stocks.map((s, i) => el("span", { class: "stock" },
          el("span", { class: "swatch", style: `background:${/^#[0-9a-f]{3,8}$/i.test(s.color) ? s.color : "transparent"}`, "aria-hidden": "true" }),
          s.label + (i < stocks.length - 1 ? ", " : ""))))
        : null);
  }

  const exportsFolder = () => {
    const sep = ctx.system.platform === "win32" ? "\\" : "/";
    return ctx.system.dataDir ? [ctx.system.dataDir, "projects", ctx.id, "exports"].join(sep) : "";
  };

  function drawResult(r) {
    const folder = exportsFolder();
    const files = el("ul", { id: "export-files", class: "files" }, ...r.files.map((f) => {
      const name = f.replace(/^exports[\\/]/, "");
      const status = el("span", { class: "hint", role: "status" });
      return el("li", {},
        el("span", { class: "file-name" }, name),
        isWindows
          ? el("button", {
            type: "button", class: "btn small", "aria-label": `Open folder of ${name}`,
            onclick: async () => {
              try {
                await api.post(`/api/projects/${encodeURIComponent(ctx.id)}/reveal`, { file: f });
                status.textContent = "";
              } catch (e) {
                status.textContent = e.message;
              }
            },
          }, "Open folder")
          : null,
        status);
    }));
    result.replaceChildren(
      el("h3", {}, r.files.length === 1 ? "Saved 1 file" : `Saved ${r.files.length} files`),
      folder ? el("p", { class: "hint folder" }, `In ${folder}`) : null,
      files,
      exportWarnings(r.warnings || []));
  }

  // The export's own warnings; the ones already under "Check before printing" aren't repeated.
  function exportWarnings(list) {
    const shown = new Set([...warnings.querySelectorAll("li")].map((li) => li.textContent));
    const fresh = [...new Set(list)].filter((w) => !shown.has(w));
    const repeated = list.length > fresh.length;
    if (!fresh.length) return repeated ? el("p", { class: "hint" }, "The points under Check before printing apply to this file too.") : null;
    return el("div", { class: "export-warnings" },
      el("p", {}, "Check before sending it to print:"),
      el("ul", {}, ...fresh.map((w) => el("li", {}, w))),
      repeated ? el("p", { class: "hint" }, "The points under Check before printing apply too.") : null);
  }

  async function doExport() {
    const piece = ctx.piece();
    if (!piece || exporting) return;
    exporting = true;
    drawControls();
    result.replaceChildren(el("p", { class: "hint" }, "Exporting… this can take half a minute."));
    try {
      await ctx.flush();
      if (ctx.isDirty()) throw new Error("the latest changes aren't saved yet. Use Try again at the top, then export");
      const r = await api.post(`/api/projects/${encodeURIComponent(ctx.id)}/export`, { pieceId: piece.id, paper: ctx.paperOf(piece), bleed, cmyk });
      drawResult(r);
    } catch (e) {
      result.replaceChildren(el("p", { class: "error" }, `The PDF wasn't made: ${e.message}`));
    }
    exporting = false;
    drawControls();
    const btn = document.getElementById("export-btn");
    if (btn) btn.focus();
  }

  // HTML pages are laid out at their real size inside a shadow root; scale that box to the page's width.
  const MM_PX = 96 / 25.4;
  const scaler = new ResizeObserver((entries) => {
    for (const e of entries) {
      const box = e.target.shadowRoot && e.target.shadowRoot.querySelector(".page-box");
      if (box) box.style.transform = `scale(${e.contentRect.width / (Number(e.target.dataset.w) * MM_PX)})`;
    }
  });

  function fit() {
    preview.classList.toggle("fit", !actualSize);
    scaler.disconnect();
    for (const div of preview.querySelectorAll(".page")) {
      const w = Number(div.dataset.w);
      const h = Number(div.dataset.h);
      const svg = div.querySelector("svg");
      const box = div.shadowRoot && div.shadowRoot.querySelector(".page-box");
      if (box) {
        if (actualSize) box.style.transform = "";
        else scaler.observe(div);
      }
      if (actualSize) {
        div.style.width = `${w}mm`;
        div.style.height = `${h}mm`;
        div.style.aspectRatio = "";
        div.style.maxWidth = "";
        if (svg) { svg.setAttribute("width", `${w}mm`); svg.setAttribute("height", `${h}mm`); }
      } else {
        div.style.width = "100%";
        div.style.height = "auto";
        div.style.maxWidth = `${w}mm`;
        div.style.aspectRatio = `${w} / ${h}`;
        if (svg) { svg.setAttribute("width", "100%"); svg.setAttribute("height", "100%"); }
      }
    }
  }

  async function renderPreview() {
    timer = null;
    const piece = ctx.piece();
    const my = ++token;
    if (!piece) {
      preview.replaceChildren();
      return;
    }
    preview.setAttribute("aria-busy", "true");
    previewStatus.textContent = "Updating the preview…";
    const stage = document.createElement("div");
    try {
      const out = await renderInto(stage, {
        project: structuredClone(ctx.project), piece: piece.id, paper: ctx.paperOf(piece), bleed, themes: ctx.themes,
      });
      if (my !== token) return;
      [...stage.children].forEach((div, i) => {
        div.dataset.w = String(out.pages[i].w);
        div.dataset.h = String(out.pages[i].h);
        div.setAttribute("aria-label", `Sheet ${i + 1} of ${out.pages.length}`);
        div.setAttribute("role", "img");
      });
      preview.replaceChildren(...stage.children);
      renderWarnings = out.warnings;
      renderedFor = piece.id;
      sheets = out.pages.length;
      fit();
      previewStatus.textContent = "";
    } catch (e) {
      if (my !== token) return;
      preview.replaceChildren(el("p", { class: "error" }, `The preview couldn't be drawn: ${e.message}`));
      sheets = null;
      previewStatus.textContent = "";
    }
    preview.removeAttribute("aria-busy");
    drawMeta();
    drawWarnings();
  }

  ctx.refresh.preview = () => {
    clearTimeout(timer);
    timer = setTimeout(renderPreview, PREVIEW_DELAY);
  };
  ctx.refresh.output = () => {
    if (renderedFor !== (ctx.piece() && ctx.piece().id)) sheets = null;
    drawMeta();
    drawControls();
    drawWarnings();
  };
  ctx.refresh.output();
  ctx.refresh.preview();
}
