"use client";

import Alert from "@/components/Alert";
import type { DraftOffer, RestoreResult } from "@/hooks/useSaveProject";

const when = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const changes = (n: number) => (n === 1 ? "1 change" : `${n} changes`);

/** Edits another tab left unsaved in this browser: put them back, or drop them. */
export default function RestoreBanner({ draft, onRestore, onDiscard }: { draft: DraftOffer; onRestore: () => void; onDiscard: () => void }) {
  const { at, moved, changes: n, kept } = draft;
  return (
    <Alert
      tone="warning"
      title="Restore unsaved edits?"
      action={
        <div className="flex gap-2">
          {n > 0 && <button type="button" onClick={onRestore} className="btn btn-sm btn-neutral">Restore</button>}
          <button type="button" onClick={onDiscard} className="btn btn-sm btn-ghost">Discard</button>
        </div>
      }
    >
      This browser kept edits made to this couple on {when(at)} that were not saved.
      {n > 0 && !moved && " Restore saves them now; Discard keeps the saved copy."}
      {n > 0 && moved && ` The couple was saved again since then. Restore puts back ${changes(n)}${kept ? `, and keeps the newer version of ${kept === 1 ? "1 that was" : `${kept} that were`} changed there too` : ""}; nothing else in the saved copy changes.`}
      {n === 0 && ` The couple was saved again since then, and ${kept === 1 ? "the one place these edits touch was" : `all ${kept} places these edits touch were`} changed there too, so there is nothing to put back. Discard to forget them.`}
    </Alert>
  );
}

/** What Restore did, in plain words. */
export function RestoredNote({ result, onClose }: { result: RestoreResult; onClose: () => void }) {
  const { restored: n, kept } = result;
  return (
    <Alert
      tone={kept ? "info" : "success"}
      title={n ? `Restored ${changes(n)}` : "Nothing restored"}
      action={<button type="button" onClick={onClose} className="btn btn-sm btn-ghost">OK</button>}
    >
      {kept
        ? `${kept === 1 ? "1 change was" : `${kept} changes were`} left out: the couple had been changed there since, so the newer version was kept. Check the page before you print.`
        : "They are being saved now."}
    </Alert>
  );
}
