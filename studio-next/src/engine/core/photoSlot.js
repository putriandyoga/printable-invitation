// Pure ES module: usable from Node and the browser.
// Photo slots of the core pieces. The option value "" means the couple's first pre-wedding photo
// (role from project.photoMeta; a photo without a role is pre-wedding), "none" means no photo, and
// anything else is one of the couple's photo files. With no photo to print the slot shows a soft
// placeholder with the theme's motif; a chosen file that isn't one of the couple's photos any more
// prints the placeholder and adds a warning. (A file missing on disk is caught when the page loads:
// renderPages warns "A photo didn't load".)
import { escHtml } from "../text.js";
import { mix, photoShapePath } from "./tokens.js";

const r2 = (n) => Math.round(n * 100) / 100;

// The option every photo piece declares; the Pieces tab adds the couple's photos after these.
export function photoOption(label = "Photo") {
  return {
    key: "photo", label, type: "choice", default: "", choicesFrom: "photos",
    choices: [{ value: "", label: "First pre-wedding photo" }, { value: "none", label: "No photo" }],
  };
}

export function preweddingPhotos(project) {
  const photos = Array.isArray(project && project.photos) ? project.photos : [];
  const meta = (project && project.photoMeta) || {};
  return photos.filter((f) => ((meta[f] && meta[f].role) || "prewedding") === "prewedding");
}

/**
 * Which photo a slot prints: { file, state } with state "photo" | "placeholder" | "none", and a
 * warning when the chosen file isn't one of the couple's photos.
 */
export function choosePhoto(project, value, index = 0) {
  const v = typeof value === "string" ? value : "";
  if (v === "none") return { file: "", state: "none" };
  if (!v) {
    const file = preweddingPhotos(project)[index] || "";
    return { file, state: file ? "photo" : "placeholder" };
  }
  const photos = Array.isArray(project && project.photos) ? project.photos : [];
  if (photos.includes(v)) return { file: v, state: "photo" };
  return { file: "", state: "placeholder", warning: `The photo ${v} isn't one of this couple's photos any more: the slot prints a placeholder. Choose another photo.` };
}

// A short stable hash for ids that follow the geometry (two drawings of the same slot share it).
export function hashId(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/**
 * Draws a photo slot. ctx: { project, options, assetUrl, art, paint (tone + shape), card, warnings? }.
 * slot: { x, y, w, h, option = "photo", index = 0, frame = true }.
 * Returns { svg, state, file }; state "none" draws nothing.
 */
export function photoSlot(ctx, { x, y, w, h, option = "photo", index = 0, frame = true }) {
  const value = ctx.options ? ctx.options[option] : "";
  const pick = choosePhoto(ctx.project, value, index);
  if (pick.warning && Array.isArray(ctx.warnings)) ctx.warnings.push(pick.warning);
  if (pick.state === "none") return { svg: "", state: "none", file: "" };
  const paint = ctx.paint || {};
  const card = ctx.card || paint.card || "rect";
  const d = photoShapePath(card, x, y, w, h);
  const id = "ph-" + hashId(d);
  let s = `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
  if (pick.state === "photo") {
    const src = typeof ctx.assetUrl === "function" ? ctx.assetUrl(pick.file) : pick.file;
    s += `<g clip-path="url(#${id})" data-photo="photo">` +
      `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="${mix(paint.paper || "#FFFFFF", paint.accent2 || "#CCCCCC", 0.18)}"/>` +
      `<image href="${escHtml(src)}" x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" preserveAspectRatio="xMidYMid slice"/></g>`;
  } else {
    const tint = mix(paint.paper || "#FFFFFF", paint.accent2 || "#CCCCCC", paint.dark ? 0.2 : 0.24);
    const m = Math.min(w, h);
    s += `<g clip-path="url(#${id})" data-photo="placeholder">` +
      `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="${tint}"/>` +
      (ctx.art && ctx.art.pattern ? ctx.art.pattern(x, y, w, h, 0.12, paint) : "") +
      `<g opacity=".6">${ctx.art && ctx.art.motif ? ctx.art.motif(x + w / 2, y + h / 2, r2(Math.min(18, m * 0.26)), paint) : ""}</g></g>`;
  }
  if (frame && ctx.art && ctx.art.photoFrame) s += ctx.art.photoFrame(x, y, w, h, { ...paint, shape: (a, b, c, e) => photoShapePath(card, a, b, c, e) });
  return { svg: s, state: pick.state, file: pick.file };
}
