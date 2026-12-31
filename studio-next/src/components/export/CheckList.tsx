"use client";

import Link from "next/link";
import { ArrowRight, CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import { useCoupleTab, type CoupleTab } from "@/stores/coupleTab";

export type CheckGroup = { pieceId: string; name: string; warnings: string[]; error?: string };

const FIX_LABELS: Record<Exclude<CoupleTab, "export">, string> = {
  details: "Add it in Details",
  photos: "Go to Photos",
  texts: "Edit its wording",
  pieces: "Open in Pieces",
};

/** The tab where a warning is fixed, read from its wording. */
export function fixTab(warning: string): Exclude<CoupleTab, "export"> {
  if (/Texts tab|questions text/i.test(warning)) return "texts";
  if (/Photos tab/i.test(warning)) return "photos";
  if (/event date|reply-by date/i.test(warning)) return "details";
  return "pieces";
}

/**
 * "Check before printing": what each ticked piece can't do for this couple, its sample texts,
 * and what the last export found (photos that didn't load or print soft), grouped per piece.
 */
export default function CheckList({ groups }: { groups: CheckGroup[] }) {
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
              <FixLinks group={g} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Links to where this piece's warnings are fixed, the piece already open there. */
function FixLinks({ group }: { group: CheckGroup }) {
  const setPieceId = useCoupleTab((s) => s.setPieceId);
  const tabs = [...new Set([...group.warnings.map(fixTab), ...(group.error ? ["pieces" as const] : [])])];
  if (!tabs.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {tabs.map((tab) => (
        <Link
          key={tab}
          href={`?tab=${tab}`}
          scroll={false}
          aria-label={`${FIX_LABELS[tab]}: ${group.name}`}
          onClick={() => setPieceId(group.pieceId)}
          className="btn btn-xs btn-ghost gap-1 px-2"
        >
          {FIX_LABELS[tab]} <ArrowRight aria-hidden className="size-3" />
        </Link>
      ))}
    </div>
  );
}
