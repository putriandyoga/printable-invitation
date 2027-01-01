"use client";

import Link from "next/link";
import { ArrowRight, CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import { useCoupleTab, type CoupleTab } from "@/stores/coupleTab";

export type CheckGroup = { pieceId: string; name: string; warnings: string[]; error?: string };

type FixTab = Exclude<CoupleTab, "export">;

/** A link to where a warning is fixed: the tab, its wording, and the part of the tab to show. */
export type Fix = { tab: FixTab; label: string; target?: string };

const OPEN_LABELS: Record<FixTab, string> = {
  details: "Open Details",
  photos: "Open Photos",
  texts: "Open Texts",
  pieces: "Open in Pieces",
};

const fix = (tab: FixTab, label: string, target?: string): Fix => ({ tab, label, ...(target ? { target } : {}) });

/**
 * Where a warning is fixed, read from its wording: none for one she can't fix in the couple (CMYK)
 * or one this doesn't know. A QR code or map is replaced in Details (placeFiles: those files).
 */
export function fixesFor(warning: string, placeFiles: readonly string[] = []): Fix[] {
  if (/^CMYK |Ghostscript/.test(warning)) return [];
  if (/Texts tab|questions text|fewer than 4 questions/i.test(warning)) return [fix("texts", "Edit its wording")];
  if (/Photos tab/i.test(warning)) return [fix("photos", "Go to Photos")];
  if (/^No (event|reply-by) date yet/i.test(warning)) return [fix("details", "Add it in Details", "details-events")];
  if (/ supports .* events; this couple has /.test(warning)) return [fix("details", "Check the events in Details", "details-events")];
  if (/ isn't available in .* yet$/.test(warning)) return [fix("details", "Change the language in Details", "details-religious")];
  if (/^A name( on the tick boxes)? is too long/.test(warning)) return [fix("details", "Check the names in Details", "details-couple")];
  if (/^".*" is too long and prints smaller|^Some text doesn't fit/.test(warning)) {
    return [fix("details", "Shorten it in Details"), fix("texts", "Shorten it in Texts")];
  }
  if (/^The (QR code|map) .* prints at about /.test(warning)) return [fix("details", "Replace it in Details", "details-events")];
  if (/^The photo .* prints at about /.test(warning)) return [fix("photos", "Replace it in Photos")];
  const lost = /^A photo didn't load: (.*)$/.exec(warning);
  if (lost) return [placeFiles.includes(lost[1]) ? fix("details", "Replace it in Details", "details-events") : fix("photos", "Replace it in Photos")];
  if (/Choose again in Pieces|Choose another photo|isn't one of this couple's photos|No sheets chosen|has no room for a white margin|^The gap between the cards is /.test(warning)) {
    return [fix("pieces", "Open in Pieces")];
  }
  return [];
}

/** One link per tab for a piece's warnings; two warnings fixed in one tab in different ways share "Open …". */
export function fixesForAll(warnings: readonly string[], placeFiles: readonly string[] = []): Fix[] {
  const byTab = new Map<FixTab, Fix>();
  for (const f of warnings.flatMap((w) => fixesFor(w, placeFiles))) {
    const had = byTab.get(f.tab);
    if (!had) byTab.set(f.tab, f);
    else if (had.label !== f.label || had.target !== f.target) byTab.set(f.tab, fix(f.tab, OPEN_LABELS[f.tab], had.target === f.target ? f.target : undefined));
  }
  return [...byTab.values()];
}

/**
 * Once the tab has opened, scrolls to the part of it that fixes the warning and moves focus there:
 * the section (target) or, without one, the opened tab, so focus does not fall to the page.
 */
export function reveal({ tab, target }: Pick<Fix, "tab" | "target">, tries = 40) {
  const tabEl = document.querySelector<HTMLElement>(`[role="tab"][id$="-tab-${tab}"][aria-selected="true"]`);
  const el = target ? document.getElementById(target) : tabEl;
  if (!tabEl || !el) {
    if (tries > 0) setTimeout(() => reveal({ tab, target }, tries - 1), 50);
    return;
  }
  if (el !== tabEl && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  el.scrollIntoView?.({ block: "start" });
  el.focus({ preventScroll: true });
}

/**
 * "Check before printing": what each ticked piece can't do for this couple, its sample texts,
 * and what the last export found (photos that didn't load or print soft), grouped per piece.
 */
export default function CheckList({ groups, placeFiles = [] }: { groups: CheckGroup[]; placeFiles?: readonly string[] }) {
  const open = groups.filter((g) => g.warnings.length || g.error);
  return (
    <section aria-labelledby="check-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="check-title" className="text-base font-medium">Check before printing</h2>
        {open.length > 0 && <span className="text-xs text-base-content/70">{`${open.length} of ${groups.length} ${groups.length === 1 ? "piece needs" : "pieces need"} a look`}</span>}
      </div>
      {open.length === 0 ? (
        <p className="flex items-start gap-2 rounded-lg border border-success/40 bg-success/10 p-3 text-sm">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
          <span>Nothing to check. Every ticked piece is ready to export.</span>
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {open.map((g) => (
            <li key={g.pieceId} aria-label={g.name} className="rounded-lg border border-base-300 bg-base-100 p-3">
              <h3 className="mb-1.5 text-sm font-medium">{g.name}</h3>
              <ul className="flex flex-col gap-1.5 text-sm">
                {g.error && (
                  <li className="flex items-start gap-2 text-error">
                    <CircleX aria-hidden className="mt-0.5 size-4 shrink-0" />
                    <span>{`The export failed: ${g.error}`}</span>
                  </li>
                )}
                {g.warnings.map((w) => (
                  <li key={w} className="flex items-start gap-2">
                    <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                    <span className="min-w-0 break-words">{w}</span>
                  </li>
                ))}
              </ul>
              <FixLinks group={g} placeFiles={placeFiles} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Links to where this piece's warnings are fixed, the piece already open there. */
function FixLinks({ group, placeFiles }: { group: CheckGroup; placeFiles: readonly string[] }) {
  const setPieceId = useCoupleTab((s) => s.setPieceId);
  const fixes = fixesForAll(group.warnings, placeFiles);
  if (!fixes.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {fixes.map((f) => (
        <Link
          key={f.tab}
          href={`?tab=${f.tab}`}
          scroll={false}
          aria-label={`${f.label}: ${group.name}`}
          onClick={() => {
            setPieceId(group.pieceId);
            reveal(f);
          }}
          className="btn btn-xs btn-ghost gap-1 px-2"
        >
          {f.label} <ArrowRight aria-hidden className="size-3" />
        </Link>
      ))}
    </div>
  );
}
