"use client";

import { AlertCircle, Check, Loader2, TriangleAlert } from "lucide-react";
import type { SaveStatus as Status } from "@/hooks/useSaveProject";

type Props = { status: Status; error?: string | null; onRetry?: () => void };

/** Autosave state, always visible in the page header. */
export default function SaveStatus({ status, error, onRetry }: Props) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-1.5 text-sm text-base-content/70">
      {status === "saving" && <><Loader2 aria-hidden className="size-4 animate-spin" />Saving…</>}
      {status === "saved" && <><Check aria-hidden className="size-4 text-success" />Saved</>}
      {status === "idle" && <span className="text-xs">Saves as you type</span>}
      {status === "conflict" && <><TriangleAlert aria-hidden className="size-4 text-warning" />Not saved</>}
      {status === "error" && (
        <>
          <AlertCircle aria-hidden className="size-4 text-error" />
          <span>Not saved{error ? `: ${error}` : ""}</span>
          {onRetry && <button type="button" onClick={onRetry} className="btn btn-xs btn-outline">Try again</button>}
        </>
      )}
    </div>
  );
}
