import type { PieceModule } from "@/themes/types";
import { paperName } from "./paper";

// <piece>-<paper>-<yyyymmdd>-<hhmm>[-bleed][-n][-cmyk].pdf, as src/server/export.ts names a PDF
const NAME = /^(.+)-\d{8}-\d{4}(?:-bleed)?(?:-(\d+))?(?:-cmyk)?\.pdf$/i;

/**
 * An exported PDF's piece and paper in plain words, from its file name: "Brochure, A4 landscape",
 * or only "Welcome banner" for a piece sized by its options.
 * pieces: where to look the piece up, the couple's own theme first (an older export may be of a
 * piece from the theme the couple had before). Null when the name is not one the studio made.
 */
export function describeExport(name: string, pieces: PieceModule[]): string | null {
  const m = NAME.exec(name);
  if (!m) return null;
  const [, stem, copy] = m;
  // ids hold hyphens too: the longest piece id the name starts with is the piece
  const piece = pieces
    .filter((p) => stem.startsWith(`${p.id}-`))
    .reduce<PieceModule | null>((best, p) => (!best || p.id.length > best.id.length ? p : best), null);
  if (!piece) return null;
  const paperId = stem.slice(piece.id.length + 1);
  const known = piece.papers.find((p) => p.id === paperId);
  // a piece sized by its options (the banner) has no paper to name, and the size is not in the name
  const paper = typeof piece.paperFor === "function" ? "" : `, ${paperName(known ?? { id: paperId })}`;
  return `${piece.name}${paper}${copy ? ` (${copy})` : ""}`;
}
