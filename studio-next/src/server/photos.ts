import sharp from "sharp";
import { ProjectError } from "../engine/project.js";

export const MAX_PHOTO = 25 * 1024 * 1024;
/** The most pixels an image may have (decoding more would take gigabytes of memory). */
export const MAX_PIXELS = 200_000_000;
export const PREVIEW_WIDTH = 1600;

export type ImageKind = "jpg" | "png" | "webp";
export const EXT_KIND: Record<string, ImageKind> = { ".jpg": "jpg", ".jpeg": "jpg", ".png": "png", ".webp": "webp" };
export const KIND_MIME: Record<ImageKind, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

// The file's own bytes decide its type, never its name or the upload's content type.
export function sniffImage(b: Buffer): ImageKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

export const mimeFor = (file: string) => KIND_MIME[EXT_KIND[file.slice(file.lastIndexOf(".")).toLowerCase()]] || "application/octet-stream";

// Checks the bytes really decode as an image; throws "unsupported" otherwise, and "too_large"
// for an image of more than `max` pixels (an import passes Infinity: a backup brings back what
// the studio once took, and sharp keeps its own limit).
export async function assertDecodable(bytes: Buffer, max = MAX_PIXELS) {
  let pixels: number;
  try {
    const m = await sharp(bytes).metadata();
    if (!m.width || !m.height) throw new Error("no size");
    pixels = m.width * m.height;
  } catch {
    throw new ProjectError("That file isn't a readable JPEG, PNG or WebP image", "unsupported");
  }
  if (pixels > max) throw new ProjectError(`That image is larger than ${MAX_PIXELS / 1e6} megapixels`, "too_large");
}

// A screen-size copy: upright (EXIF rotation applied), at most 1600 px wide, never enlarged.
export async function makePreview(bytes: Buffer, kind: ImageKind): Promise<Buffer> {
  const img = sharp(bytes).rotate().resize({ width: PREVIEW_WIDTH, withoutEnlargement: true });
  try {
    if (kind === "png") return await img.png().toBuffer();
    if (kind === "webp") return await img.webp({ quality: 85 }).toBuffer();
    return await img.jpeg({ quality: 85 }).toBuffer();
  } catch {
    throw new ProjectError("That file isn't a readable JPEG, PNG or WebP image", "unsupported");
  }
}
