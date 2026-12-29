// The guide's screenshots, from docs/guide/img only. Written out at build time.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { imageDir, images } from "@/server/guide";

export const runtime = "nodejs";
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return images().map((file) => ({ file }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  // Only a name that is in the folder listing is read, so no path can leave it.
  if (!images().includes(file)) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await readFile(path.join(imageDir(), file))), { headers: { "Content-Type": "image/png" } });
}
