import { pieceEntry } from "@/engine/options.js";
import type { Project } from "@/themes/types";

/**
 * What a piece's drawing can depend on: the project without its save stamp and without the other
 * pieces' entries (their ticks and options never change this piece), and without this piece's own
 * tick. Ticking a piece, or setting another piece's option, redraws neither its thumbnail nor its
 * preview. A piece with no entry yet reads as one with no options, as the engine reads it.
 */
export function drawKey(p: Project, pieceId: string) {
  const { inOrder: _inOrder, ...own } = pieceEntry(p, pieceId) as { inOrder: boolean }; // eslint-disable-line @typescript-eslint/no-unused-vars
  return JSON.stringify({ ...p, updatedAt: undefined, pieces: { [pieceId]: own } });
}
