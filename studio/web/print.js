import { resolveTexts } from "../shared/project.js";
import { frame } from "../shared/page.js";

const LOAD_CAP_MS = 15000;
const capped = (promise, ms = LOAD_CAP_MS, onTimeout) => Promise.race([promise, new Promise((r) => setTimeout(() => r(onTimeout), ms))]);

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Couldn't load ${url} (${r.status})`);
  return r.json();
}

function loadFonts(themeId, fontsFile) {
  const href = `/themes/${encodeURIComponent(themeId)}/${fontsFile || "fonts.css"}`;
  if (document.querySelector(`link[data-theme-fonts="${href}"]`)) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.themeFonts = href;
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

const asSvg = (page) => (/^\s*<svg\b/.test(page.svg) ? page : {
  ...page,
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${page.w} ${page.h}" width="${page.w}mm" height="${page.h}mm">${page.svg}</svg>`,
});

async function settle(el, warnings) {
  await capped(loadFontsInUse());
  const srcs = new Set();
  for (const node of el.querySelectorAll("image, img")) {
    const src = node.getAttribute("href") || node.getAttribute("xlink:href") || node.getAttribute("src");
    if (src) srcs.add(src);
  }
  await Promise.all([...srcs].map(async (src) => {
    const loaded = await capped(new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    }), LOAD_CAP_MS, false);
    if (!loaded) warnings.push(`A photo didn't load: ${decodeURIComponent(src.split("/").pop())}`);
  }));
}

async function loadFontsInUse() {
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  await document.fonts.ready;
}

// Renders every page of a piece into el. Returns { pages (framed), warnings }.
// project is a project id (fetched from the API) or an already-loaded project object;
// themes is the /api/themes list when the caller already has it.
export async function renderInto(el, { project: projectOrId, piece: pieceId, paper: paperId, bleed = false, themes: knownThemes }) {
  const project = typeof projectOrId === "object" && projectOrId
    ? projectOrId
    : await getJson(`/api/projects/${encodeURIComponent(projectOrId)}`);
  const themes = knownThemes || await getJson("/api/themes");
  const themeInfo = themes.find((t) => t.id === project.themeId);
  if (!themeInfo) throw new Error(`Unknown theme ${project.themeId}`);
  const base = `/themes/${encodeURIComponent(themeInfo.id)}`;
  const texts = (await import(`${base}/texts.js`)).default;
  const piece = (await import(`${base}/pieces/${encodeURIComponent(pieceId)}.js`)).default;
  const paper = piece.papers.find((p) => p.id === paperId);
  if (!paper) throw new Error(`${piece.name} can't be printed on paper ${paperId}`);
  await loadFonts(themeInfo.id, themeInfo.fonts);
  const options = (project.pieces && project.pieces[pieceId] && project.pieces[pieceId].options) || {};
  const out = piece.render({
    project,
    texts: resolveTexts(texts, project.lang, project.texts),
    options,
    paper,
    lang: project.lang,
    theme: { ...themeInfo, texts },
    assetUrl: (file) => `/files/${encodeURIComponent(project.id)}/photos/${encodeURIComponent(file)}`,
  });
  const pages = out.pages.map((p) => frame(asSvg(p), { bleed: !!bleed }));
  el.textContent = "";
  for (const p of pages) {
    const div = document.createElement("div");
    div.className = "page";
    div.style.width = `${p.w}mm`;
    div.style.height = `${p.h}mm`;
    div.innerHTML = p.svg;
    el.appendChild(div);
  }
  const warnings = [...(out.warnings || [])];
  await settle(el, warnings);
  return { pages, warnings };
}

async function main() {
  const q = new URLSearchParams(location.search);
  const out = document.getElementById("out");
  try {
    const { pages, warnings } = await renderInto(out, {
      project: q.get("project"),
      piece: q.get("piece"),
      paper: q.get("paper"),
      bleed: q.get("bleed") === "1",
    });
    if (!pages.length) throw new Error("The piece has no pages to print");
    const style = document.createElement("style");
    style.textContent = `@page { size: ${pages[0].w}mm ${pages[0].h}mm; margin: 0 }`;
    document.head.appendChild(style);
    window.__printWarnings = warnings;
    window.__printReady = true;
  } catch (e) {
    window.__printError = e.message;
    const div = document.createElement("div");
    div.id = "error";
    div.textContent = e.message;
    out.replaceChildren(div);
  }
}

if (document.getElementById("out") && new URLSearchParams(location.search).has("project")) main();
