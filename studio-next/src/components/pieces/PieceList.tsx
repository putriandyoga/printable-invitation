"use client";

import { CircleAlert } from "lucide-react";
import { useCouple } from "@/components/couple/CoupleProvider";
import PieceThumb from "@/components/preview/PieceThumb";
import { kindLabel } from "@/constants/pieceKinds";
import { pieceEntry } from "@/engine/options.js";
import { listThemes } from "@/themes/registry";
import type { PieceModule, Project, ThemeEntry } from "@/themes/types";
import { paperName } from "@/utils/paper";
import { savePiece } from "./savePiece";

type Props = {
  theme: ThemeEntry;
  project: Project;
  selected: string | null;
  onSelect: (pieceId: string) => void;
  /** Small live first pages beside the names (off in tests). */
  thumbnails?: boolean;
};

const sizeOf = (piece: PieceModule) => {
  if (typeof piece.paperFor === "function") return "Size from its options";
  const names = piece.papers.map(paperName);
  return names.length ? `${names.join(", ")} paper` : "";
};

const nameOf = (id: string) => listThemes().flatMap((t) => t.pieces).find((p) => p.id === id)?.name ?? id;

/** Every piece of the theme: pick one to preview it, tick the ones this couple ordered. */
export default function PieceList({ theme, project, selected, onSelect, thumbnails = true }: Props) {
  const { save } = useCouple();
  const ticked = theme.pieces.filter((p) => pieceEntry(project, p.id).inOrder).length;
  // ticked pieces from another theme stay listed so nothing ordered is forgotten
  const missing = Object.entries(project.pieces ?? {})
    .filter(([id, e]) => (e as { inOrder?: boolean })?.inOrder && !theme.pieces.some((p) => p.id === id))
    .map(([id]) => id);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-medium">Pieces</h2>
        <span className="text-xs text-base-content/70">{`${ticked} of ${theme.pieces.length} in this order`}</span>
      </div>
      <p className="text-xs text-base-content/70">Choose a piece to preview it. Tick the ones this couple ordered.</p>
      <ul className="flex flex-col gap-1.5">
        {theme.pieces.map((p) => {
          const isOn = p.id === selected;
          const inOrder = pieceEntry(project, p.id).inOrder;
          return (
            <li
              key={p.id}
              aria-label={p.name}
              className={`flex items-center gap-2 rounded-lg border p-1.5 pr-3 transition-colors ${
                isOn ? "border-neutral bg-base-100" : "border-transparent hover:border-base-300 hover:bg-base-100"
              }`}
            >
              <button
                type="button"
                aria-pressed={isOn}
                onClick={() => onSelect(p.id)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md text-left"
              >
                {thumbnails && <PieceThumb piece={p} project={project} theme={theme} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="badge badge-xs badge-outline whitespace-nowrap">{kindLabel(p.kind)}</span>
                    <span className="truncate text-xs text-base-content/60">{sizeOf(p)}</span>
                  </span>
                </span>
              </button>
              <label className="flex shrink-0 cursor-pointer flex-col items-center gap-0.5" title="In this order">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm checkbox-success"
                  checked={inOrder}
                  aria-label={`In this order: ${p.name}`}
                  onChange={(e) => savePiece(save, p.id, () => ({ inOrder: e.target.checked }))}
                />
                <span aria-hidden className="text-[10px] leading-none text-base-content/60">Order</span>
              </label>
            </li>
          );
        })}
        {missing.map((id) => (
          <li key={id} aria-label={id} className="flex items-center gap-2 rounded-lg border border-dashed border-warning/60 p-2 text-sm">
            <CircleAlert aria-hidden className="size-4 shrink-0 text-warning" />
            <span className="min-w-0 flex-1 truncate">{nameOf(id)}</span>
            <span className="badge badge-sm badge-warning badge-soft whitespace-nowrap">{`Not in ${theme.name}`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
