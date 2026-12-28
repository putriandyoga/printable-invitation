import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";

export type CheckGroup = { pieceId: string; name: string; warnings: string[]; error?: string };

/**
 * "Check before printing": what each ticked piece can't do for this couple, its sample texts,
 * and what the last export found (photos that didn't load or print soft), grouped per piece.
 */
export default function CheckList({ groups }: { groups: CheckGroup[] }) {
  const open = groups.filter((g) => g.warnings.length || g.error);
  return (
    <section aria-labelledby="check-title" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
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
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
