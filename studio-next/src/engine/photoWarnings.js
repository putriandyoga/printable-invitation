// Pure ES module: usable from Node and the browser.
// "Check before printing" for the photos of a piece: a file that didn't load, and a photo whose
// effective resolution in its slot is under 200 dpi. The print route measures the photos
// (renderPages with measure: true) and passes them in as `measured`.

export const MIN_DPI = 200;
const MM_PER_INCH = 25.4;

// Dots per inch a photo of width x height pixels gets in a slot of wMm x hMm.
// cover: the photo is cropped to fill the slot; contain: it fits inside; fill: it is stretched.
export function effectiveDpi({ width, height }, { wMm, hMm, fit = "cover" }) {
  if (!(width > 0 && height > 0 && wMm > 0 && hMm > 0)) return Infinity;
  const perPxW = wMm / width;
  const perPxH = hMm / height;
  if (fit === "fill") return Math.min(width / (wMm / MM_PER_INCH), height / (hMm / MM_PER_INCH));
  const mmPerPx = fit === "contain" ? Math.min(perPxW, perPxH) : Math.max(perPxW, perPxH);
  return MM_PER_INCH / mmPerPx;
}

// What the file is to the couple: one of their photos, an event's QR code or its map.
function whatIs(project, file) {
  for (const e of (project && project.events) || []) {
    if (e && e.qr === file) return "The QR code";
    if (e && e.map === file) return "The map";
  }
  return "The photo";
}

/**
 * @param {any} project the couple
 * @param {any} piece the piece being printed (kept for the interface; photos come from measured)
 * @param {any} options the piece's resolved options
 * @param {{ file: string, loaded: boolean, width: number, height: number, slots: { wMm: number, hMm: number, fit?: string }[] }[]} [measured]
 * @returns {string[]}
 */
export function photoWarnings(project, piece, options, measured = []) {
  const out = [];
  for (const photo of measured || []) {
    if (!photo || !photo.file) continue;
    if (!photo.loaded) {
      out.push(`A photo didn't load: ${photo.file}`);
      continue;
    }
    const dpis = (photo.slots || []).map((slot) => effectiveDpi(photo, slot)).filter((d) => Number.isFinite(d));
    if (!dpis.length) continue;
    const worst = Math.min(...dpis);
    if (worst < MIN_DPI) {
      out.push(`${whatIs(project, photo.file)} ${photo.file} prints at about ${Math.floor(worst + 1e-6)} dpi in its slot, under ${MIN_DPI} dpi, so it may look soft. Use a larger file.`);
    }
  }
  return [...new Set(out)];
}
