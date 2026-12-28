import { pieceEntry } from "@/engine/options.js";
import type { Project } from "@/themes/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type PieceEntry = { inOrder: boolean; options: Record<string, any>; paper?: string };
type Save = (patch: (p: Project) => Partial<Project>) => void;

/** Changes one piece's stored settings through the couple's autosave; the entry is made on first write. */
export function savePiece(save: Save, pieceId: string, change: (entry: PieceEntry) => Partial<PieceEntry>) {
  save((p) => {
    const cur = pieceEntry(p, pieceId) as PieceEntry;
    return { pieces: { ...(p.pieces ?? {}), [pieceId]: { ...cur, ...change(cur) } } };
  });
}

/** Sets one option of a piece. */
export function savePieceOption(save: Save, pieceId: string, key: string, value: unknown) {
  savePiece(save, pieceId, (e) => ({ options: { ...e.options, [key]: value } }));
}
