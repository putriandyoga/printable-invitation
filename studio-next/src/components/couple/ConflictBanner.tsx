"use client";

import { useState } from "react";
import Alert from "@/components/Alert";

export default function ConflictBanner({ onReload }: { onReload: () => Promise<void> | void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Alert
      tone="warning"
      title="This couple was changed in another tab"
      action={
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try { await onReload(); } finally { setBusy(false); }
          }}
          className="btn btn-sm btn-neutral"
        >
          Reload
        </button>
      }
    >
      Your latest edits were not saved, so nothing was overwritten. Reload to load the newest version; the edits made here since then are dropped.
    </Alert>
  );
}
