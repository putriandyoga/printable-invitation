import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

// Test helpers only (not imported by app code).
export const tempDir = () => fs.mkdtemp(path.join(os.tmpdir(), "studio-"));
export const rmDir = (dir: string) => fs.rm(dir, { recursive: true, force: true });

export const makeImage = (width = 40, height = 30, format: "jpeg" | "png" | "webp" = "jpeg") =>
  sharp({ create: { width, height, channels: 3, background: "#d9a441" } }).toFormat(format).toBuffer();
