"use client";

import { memo, useCallback, useState } from "react";
import { CircleAlert } from "lucide-react";
import { useCouple } from "@/components/couple/CoupleProvider";
import { drawKey } from "@/components/preview/drawKey";
import PieceThumb from "@/components/preview/PieceThumb";
import { kindBadge } from "@/constants/pieceKinds";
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
  const { save, status } = useCouple();
  // during a conflict nothing is saved, so a tick would show what isn't in the order
  const locked = status === "conflict";
  const tick = useCallback((pieceId: string, on: boolean) => savePiece(save, pieceId, () => ({ inOrder: on })), [save]);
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
        {theme.pieces.map((p) => (
          <PieceRow
            key={p.id}
            piece={p}
            selected={p.id === selected}
            inOrder={pieceEntry(project, p.id).inOrder}
            onSelect={onSelect}
            onTick={tick}
            locked={locked}
            thumb={thumbnails ? { project, theme, drawKey: drawKey(project, p.id) } : null}
          />
        ))}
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

type RowProps = {
  piece: PieceModule;
  selected: boolean;
  inOrder: boolean;
  onSelect: (pieceId: string) => void;
  /** Saves the tick; false when the autosave refused it. */
  onTick: (pieceId: string, on: boolean) => boolean;
  /** No ticking while the couple is in conflict. */
  locked: boolean;
  thumb: { project: Project; theme: ThemeEntry; drawKey: string } | null;
};

/**
 * One piece in the list. The tick shows as soon as the autosave takes it, before the save has gone
 * round the couple's copy; the row follows the saved copy again once that changes. A tick the
 * autosave refuses (a conflict) never shows.
 */
const PieceRow = memo(
  function PieceRow({ piece: p, selected, inOrder, onSelect, onTick, locked, thumb }: RowProps) {
    const [ticked, setTicked] = useState(inOrder);
    const [saved, setSaved] = useState(inOrder);
    if (saved !== inOrder) {
      setSaved(inOrder);
      setTicked(inOrder);
    }
    const badge = kindBadge(p);
    return (
      <li
        aria-label={p.name}
        className={`flex items-center gap-2 rounded-lg border p-1.5 pr-3 transition-colors ${
          selected ? "border-neutral bg-base-100" : "border-transparent hover:border-base-300 hover:bg-base-100"
        }`}
      >
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => onSelect(p.id)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md text-left"
        >
          {thumb && <PieceThumb piece={p} {...thumb} />}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{p.name}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
              {badge && <span className="badge badge-xs badge-outline whitespace-nowrap">{badge}</span>}
              <span className="truncate text-xs text-base-content/60">{sizeOf(p)}</span>
            </span>
          </span>
        </button>
        <label className={`flex shrink-0 flex-col items-center gap-0.5 ${locked ? "cursor-not-allowed" : "cursor-pointer"}`} title={locked ? "Reload the couple first" : "In this order"}>
          <input
            type="checkbox"
            className="checkbox checkbox-sm checkbox-success"
            checked={ticked}
            disabled={locked}
            aria-label={`In this order: ${p.name}`}
            onChange={(e) => {
              const on = e.target.checked;
              if (onTick(p.id, on)) setTicked(on);
            }}
          />
          <span aria-hidden className="text-[10px] leading-none text-base-content/60">Order</span>
        </label>
      </li>
    );
  },
  // the thumbnail's project matters only through its drawKey
  (a, b) =>
    a.piece === b.piece && a.selected === b.selected && a.inOrder === b.inOrder && a.onSelect === b.onSelect &&
    a.onTick === b.onTick && a.locked === b.locked && a.thumb?.drawKey === b.thumb?.drawKey && a.thumb?.theme === b.thumb?.theme,
);
