"use client";

import { useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { switchTheme } from "@/engine/switchTheme.js";
import { useDialog } from "@/hooks/useDialog";
import type { Project } from "@/services/types/project";
import type { PublicTheme } from "@/services/types/theme";

type Props = {
  project: Project;
  current: PublicTheme;
  themes: PublicTheme[];
  onApply: (next: Project) => void;
  onClose: () => void;
};

/** Pick another theme, read what will change, then apply. Nothing changes until "Change theme". */
export default function ThemeSwitchDialog({ project, current, themes, onApply, onClose }: Props) {
  const others = themes.filter((t) => t.id !== current.id);
  const [targetId, setTargetId] = useState<string | null>(others[0]?.id ?? null);
  const target = others.find((t) => t.id === targetId);
  const result = target ? switchTheme(project, current, target) : null;
  const pieceName = (theme: PublicTheme, id: string) => theme.pieces.find((p) => p.id === id)?.name ?? id;

  // Tab stays in the window; Escape closes it
  const box = useDialog(onClose);

  return (
    <div className="modal modal-open" role="dialog" aria-modal="true" aria-labelledby="switch-title">
      <div ref={box} className="modal-box flex max-h-[90vh] w-11/12 max-w-3xl flex-col gap-4 overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="switch-title" className="text-lg font-semibold">Change theme</h2>
            <p className="text-sm text-base-content/70">Currently {current.name}. Your details and photos stay as they are.</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm btn-circle" aria-label="Close" title="Close" onClick={onClose}><X className="size-4" /></button>
        </div>

        {others.length === 0 ? (
          <p className="text-sm">There is no other theme to switch to yet.</p>
        ) : (
          <>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">New theme</legend>
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(9rem,1fr))]">
                {others.map((t, i) => (
                  <button
                    key={t.id}
                    type="button"
                    autoFocus={i === 0}
                    aria-pressed={t.id === targetId}
                    aria-labelledby={`switch-${t.id}-name`}
                    aria-describedby={`switch-${t.id}-about`}
                    title={t.description || undefined}
                    onClick={() => setTargetId(t.id)}
                    className={`flex flex-col overflow-hidden rounded-lg border-2 text-left ${t.id === targetId ? "border-neutral" : "border-base-300 hover:border-base-content/40"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={t.preview} alt="" loading="lazy" className="aspect-3/2 w-full bg-base-200 object-cover" />
                    <span className="flex flex-col gap-0.5 p-2">
                      <span id={`switch-${t.id}-name`} className="text-sm font-medium">{t.name}</span>
                      {/* the chosen theme's description shows whole; the others are cut to two lines */}
                      <span id={`switch-${t.id}-about`} className={`text-xs text-base-content/70 ${t.id === targetId ? "" : "line-clamp-2"}`}>{t.description}</span>
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            {target && result && (
              <section aria-label="What will change" className="flex flex-col gap-3 rounded-lg border border-base-300 p-4 text-sm">
                <h3 className="font-medium">What will change</h3>
                <div>
                  <p className="font-medium">Pieces kept ({result.mapped.length})</p>
                  {result.mapped.length === 0 ? (
                    <p className="text-base-content/70">No ticked piece carries over.</p>
                  ) : (
                    <ul className="mt-1 flex flex-col gap-1">
                      {result.mapped.map((m: { fromId: string; fromName: string; toName: string }) => (
                        <li key={m.fromId} className="flex flex-wrap items-center gap-1.5">
                          {m.fromName} <ArrowRight aria-label="becomes" className="size-3.5" /> {m.toName}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="font-medium">Pieces dropped ({result.dropped.length})</p>
                  {result.dropped.length === 0 ? (
                    <p className="text-base-content/70">None. Every ticked piece has a match.</p>
                  ) : (
                    <>
                      <ul className="mt-1 list-disc pl-5">
                        {result.dropped.map((d: { pieceId: string; name: string }) => <li key={d.pieceId}>{d.name}</li>)}
                      </ul>
                      <p className="text-base-content/70">{target.name} has no piece like these, so they are unticked.</p>
                    </>
                  )}
                </div>
                <div>
                  <p className="font-medium">Options reset ({result.reset.length})</p>
                  {result.reset.length === 0 ? (
                    <p className="text-base-content/70">None.</p>
                  ) : (
                    <ul className="mt-1 list-disc pl-5">
                      {result.reset.map((r: { pieceId: string; option: string }) => (
                        <li key={`${r.pieceId}:${r.option}`}>{pieceName(target, r.pieceId)}: {r.option} goes back to the default</li>
                      ))}
                    </ul>
                  )}
                </div>
                <p className="text-base-content/70">
                  {result.dropped.length || result.reset.length
                    ? "Dropped pieces and reset options are not kept, so switching back later starts them from the defaults."
                    : "You can switch back later; this theme is remembered in the couple's history."}
                </p>
              </section>
            )}
          </>
        )}

        <div className="modal-action mt-0">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!result} onClick={() => result && onApply(result.project)}>
            Change theme
          </button>
        </div>
      </div>
      <button type="button" tabIndex={-1} className="modal-backdrop" aria-label="Close" onClick={onClose} />
    </div>
  );
}
