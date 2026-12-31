"use client";

import Alert from "@/components/Alert";
import type { DraftOffer } from "@/hooks/useSaveProject";

const when = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Edits a closed tab left unsaved in this browser: put them back, or drop them. */
export default function RestoreBanner({ draft, onRestore, onDiscard }: { draft: DraftOffer; onRestore: () => void; onDiscard: () => void }) {
  return (
    <Alert
      tone="warning"
      title="Restore unsaved edits?"
      action={
        <div className="flex gap-2">
          <button type="button" onClick={onRestore} className="btn btn-sm btn-neutral">Restore</button>
          <button type="button" onClick={onDiscard} className="btn btn-sm btn-ghost">Discard</button>
        </div>
      }
    >
      This browser kept edits made to this couple on {when(draft.at)} that were not saved before the tab closed.
      {draft.moved
        ? " The couple was saved again since then: restoring puts those edits over the saved copy (photos added since stay)."
        : " Restore saves them now; Discard keeps the saved copy."}
    </Alert>
  );
}
