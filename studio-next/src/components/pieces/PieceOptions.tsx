"use client";

import { Info } from "lucide-react";
import { useCouple } from "@/components/couple/CoupleProvider";
import { usePhotos } from "@/hooks/usePhotos";
import { optionsWithDefaults, paperOf, pieceEntry, sheetOf } from "@/engine/options.js";
import type { PieceModule, Project, ThemeEntry } from "@/themes/types";
import { paperLabel } from "@/utils/paper";
import OptionControl, { type PhotoChoice } from "./OptionControl";
import { savePiece, savePieceOption } from "./savePiece";

type Props = { piece: PieceModule; project: Project; theme: ThemeEntry };

const swatch = (color: string) => (/^#[0-9a-f]{3,8}$/i.test(color) ? color : "transparent");

/** The couple's photos for a photo choice: pre-wedding ones first, each group in the couple's order. */
export function photoChoices(project: Project, url: (file: string) => string): PhotoChoice[] {
  const photos: string[] = Array.isArray(project.photos) ? project.photos : [];
  const isPre = (f: string) => (project.photoMeta?.[f]?.role ?? "prewedding") === "prewedding";
  return [...photos.filter(isPre), ...photos.filter((f) => !isPre(f))].map((file) => ({ file, prewedding: isPre(file), url: url(file) }));
}

/** The selected piece's order tick, paper and options. Every change goes to the couple's autosave. */
export default function PieceOptions({ piece, project, theme }: Props) {
  const { id, save } = useCouple();
  const { url } = usePhotos(id);
  const entry = pieceEntry(project, piece.id);
  const paper = paperOf(piece, project);
  const stocks = (piece.stocks ?? []).map((s) => theme.stocks.find((t) => t.id === s)).filter((s) => !!s);
  const options = piece.options ?? [];
  // each paper as the sheet really prints with these options (the white margin can turn it)
  const chosen = optionsWithDefaults(piece, entry.options);
  // a piece with a card stock option shows the stocks there; the others list the stocks they suit
  const stockList = stocks.length > 0 && !options.some((o) => o.key === "stock");
  const photos = options.some((o) => o.choicesFrom === "photos") ? photoChoices(project, (f) => url(f, "preview")) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="toggle toggle-sm toggle-success"
            checked={entry.inOrder}
            onChange={(e) => savePiece(save, piece.id, () => ({ inOrder: e.target.checked }))}
          />
          In this order
        </label>
        {stockList && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-base-content/70">
            Print on:
            {stocks.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-3.5 rounded-sm border border-base-300" style={{ background: swatch(s.color) }} />
                {s.label}
              </span>
            ))}
          </p>
        )}
      </div>

      {typeof piece.paperFor !== "function" && piece.papers.length > 0 && (
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-sm font-medium">Paper</legend>
          <div className="join flex-wrap">
            {piece.papers.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === paper}
                onClick={() => savePiece(save, piece.id, () => ({ paper: p.id }))}
                className={`btn btn-sm join-item ${p.id === paper ? "btn-neutral" : "bg-base-100"}`}
              >
                {paperLabel(sheetOf(piece, p, chosen))}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {piece.bleed === "own" && (
        <p className="flex items-center gap-2 text-sm text-base-content/70">
          <Info aria-hidden className="size-4 shrink-0" />
          This banner has its own bleed
        </p>
      )}

      {options.length > 0 ? (
        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {options.map((opt) => (
            <OptionControl
              key={opt.key}
              opt={opt}
              options={options}
              own={entry.options}
              photos={photos}
              onChange={(key, value) => savePieceOption(save, piece.id, key, value)}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-base-content/70">This piece has no options. Its wording is in the Texts tab.</p>
      )}
    </div>
  );
}
