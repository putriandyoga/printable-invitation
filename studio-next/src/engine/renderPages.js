// Browser only: draws every page of a piece into an element, for the live preview and the print
// route. Ported from the old studio's web/print.js renderInto.
import { resolveTexts } from "./project.js";
import { frame } from "./page.js";
import { optionsWithDefaults, paperOf, pieceEntry } from "./options.js";

const LOAD_CAP_MS = 15000;
const capped = (promise, ms = LOAD_CAP_MS, onTimeout) =>
  Promise.race([promise, new Promise((r) => setTimeout(() => r(onTimeout), ms))]);

// The URL of one of the couple's photos. On screen the 1600 px copy; in print the original.
export function assetUrl(projectId, file, { preview = false } = {}) {
  return `/api/projects/${encodeURIComponent(projectId)}/photos/${encodeURIComponent(file)}${preview ? "?size=preview" : ""}`;
}

// Links a theme's font stylesheet once and resolves when it has loaded (or failed, or timed out).
const fontLoads = new Map();
export function ensureThemeFonts(href, { capMs = LOAD_CAP_MS } = {}) {
  if (!href || typeof document === "undefined") return Promise.resolve();
  if (fontLoads.has(href)) return fontLoads.get(href);
  const existing = [...document.head.querySelectorAll('link[rel="stylesheet"]')].find((l) => l.getAttribute("href") === href);
  const link = existing || document.createElement("link");
  const done = existing && existing.sheet
    ? Promise.resolve()
    : capped(new Promise((resolve) => {
      link.addEventListener("load", () => resolve(), { once: true });
      link.addEventListener("error", () => resolve(), { once: true });
    }), capMs);
  if (!existing) {
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.themeFonts = href;
    document.head.appendChild(link);
  }
  fontLoads.set(href, done);
  return done;
}

async function loadFontsInUse() {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  await document.fonts.ready;
}

const asSvg = (page) => (/^\s*<svg\b/.test(page.svg) ? page : {
  ...page,
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${page.w} ${page.h}" width="${page.w}mm" height="${page.h}mm">${page.svg}</svg>`,
});
const isHtml = (p) => typeof p.html === "string";

// el and every shadow root below it (HTML pages live in one shadow root each).
function treesOf(el) {
  const out = [el];
  for (let i = 0; i < out.length; i++) {
    for (const node of out[i].querySelectorAll("*")) if (node.shadowRoot) out.push(node.shadowRoot);
  }
  return out;
}

async function settle(el, warnings, capMs) {
  await capped(loadFontsInUse(), capMs);
  const srcs = new Set();
  for (const tree of treesOf(el)) {
    for (const node of tree.querySelectorAll("image, img")) {
      const src = node.getAttribute("href") || node.getAttribute("xlink:href") || node.getAttribute("src");
      if (src) srcs.add(new URL(src, document.baseURI).href);
    }
  }
  await Promise.all([...srcs].map(async (src) => {
    const loaded = await capped(new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    }), capMs, false);
    if (!loaded) {
      const name = decodeURIComponent(new URL(src).pathname.split("/").pop() || src);
      warnings.push(`A photo didn't load: ${name}`);
    }
  }));
}

// Renders every page of a piece into el and returns { pages (framed), warnings }.
// piece: a piece module or its id in theme.pieces; theme: the registry entry (with texts);
// paperId: ignored by pieces that size their own page (paperFor); bleed: the studio's 3 mm bleed,
// never for a piece with its own ("own"); assetUrl(file): a photo's URL; maxPages: only the first
// pages go into el (the piece list's thumbnails).
/**
 * @param {HTMLElement} el
 * @param {{ piece: any, project: any, theme: any, paperId?: string, bleed?: boolean,
 *   assetUrl?: (file: string) => string, maxPages?: number, capMs?: number }} opts
 * @returns {Promise<{ pages: any[], warnings: string[] }>}
 */
export async function renderPages(el, { piece: pieceOrId, project, theme, paperId, bleed = false, assetUrl: urlOf, maxPages, capMs = LOAD_CAP_MS }) {
  if (!theme) throw new Error(`The theme ${project && project.themeId} isn't installed`);
  const piece = typeof pieceOrId === "string" ? theme.pieces.find((p) => p.id === pieceOrId) : pieceOrId;
  if (!piece) throw new Error(`${theme.name} has no piece ${pieceOrId}`);
  const options = optionsWithDefaults(piece, pieceEntry(project, piece.id).options);
  // a piece with paperFor sizes its own page from its options (the paper id is not a choice)
  const wanted = paperId || paperOf(piece, project);
  const paper = typeof piece.paperFor === "function" ? piece.paperFor(options) : piece.papers.find((p) => p.id === wanted);
  if (!paper) throw new Error(`${piece.name} can't be printed on paper ${wanted}`);
  await ensureThemeFonts(theme.fontsHref, { capMs });
  const out = piece.render({
    project,
    texts: resolveTexts(theme.texts, project.lang, project.texts),
    options,
    paper,
    lang: project.lang,
    theme,
    assetUrl: typeof urlOf === "function" ? urlOf : (file) => assetUrl(project.id, file),
  });
  const withBleed = !!bleed && !!piece.bleed && piece.bleed !== "own";
  const pages = (out.pages || []).map((p) => frame(isHtml(p) ? p : asSvg(p), { bleed: withBleed }));
  const shown = typeof maxPages === "number" ? pages.slice(0, Math.max(0, maxPages)) : pages;
  el.textContent = "";
  const roots = [];
  for (const p of shown) {
    const div = document.createElement("div");
    div.className = "page";
    div.style.width = `${p.w}mm`;
    div.style.height = `${p.h}mm`;
    div.dataset.w = String(p.w);
    div.dataset.h = String(p.h);
    if (isHtml(p)) {
      // Each HTML page gets its own shadow root: the piece css and svg ids stay per page.
      // The theme's fonts.css is linked in the document and its @font-face rules apply inside.
      const root = div.attachShadow({ mode: "open" });
      // .page-box is the page's own size; the preview scales it to its width (PageView).
      root.innerHTML = `<style>${piece.css || ""}</style><div class="page-box" style="width:${p.w}mm; height:${p.h}mm; transform-origin:0 0">${p.html}</div>`;
      roots.push(root);
    } else {
      div.innerHTML = p.svg;
    }
    el.appendChild(div);
  }
  if (roots.length && typeof piece.fit === "function") {
    await capped(loadFontsInUse(), capMs);
    // fit measures layout, so a detached target (the preview's stage) is laid out off-screen meanwhile.
    const holder = el.isConnected ? null : document.createElement("div");
    if (holder) {
      holder.style.cssText = "position:absolute; left:-100000px; top:0; visibility:hidden";
      holder.appendChild(el);
      document.body.appendChild(holder);
    }
    try {
      for (const root of roots) piece.fit(root);
    } finally {
      if (holder) {
        holder.removeChild(el);
        holder.remove();
      }
    }
  }
  const warnings = [...(out.warnings || [])];
  await settle(el, warnings, capMs);
  return { pages, warnings: [...new Set(warnings)] };
}
