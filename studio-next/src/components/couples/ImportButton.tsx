"use client";

import { useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload } from "lucide-react";
import { useDialog } from "@/hooks/useDialog";
import { projectsService } from "@/services/api/projects";
import type { ImportResult } from "@/services/types/project";

/** Brings in a couple from a couple file (.json) or a .zip made by the couple page's Back up menu. */
export default function ImportButton() {
  const router = useRouter();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  // the summary gives the focus back here: the button was disabled while importing, so the
  // browser had dropped the focus by the time the summary opened
  const button = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<(ImportResult & { fromJson: boolean }) | null>(null);

  const pick = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file) return;
    setError("");
    setResult(null);
    setBusy(true);
    setProgress(0);
    try {
      const { project, missingPhotos, missingImages = [] } = await projectsService.importFile(file, setProgress);
      await qc.invalidateQueries({ queryKey: ["projects"] });
      // stay here until the summary is read: leaving the page would take it with us
      setResult({ project, missingPhotos, missingImages, fromJson: /\.json$/i.test(file.name) });
    } catch (e) {
      setError((e as Error).message || "The import did not work.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <input ref={input} type="file" accept=".json,.zip,application/json,application/zip" className="hidden" aria-label="Choose a couple file to import" onChange={(e) => void pick(e.target.files?.[0])} />
      <button ref={button} type="button" className="btn btn-outline gap-2" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Upload aria-hidden className="size-4" />}
        Import a couple
      </button>
      {busy && (
        <div role="status" className="flex items-center gap-2 text-xs text-base-content/70">
          Importing…
          <progress className="progress w-24" value={progress !== null ? Math.round(progress * 100) : undefined} max={100} aria-label="Import progress" />
        </div>
      )}
      {error && <p role="alert" className="max-w-72 text-right text-xs text-error">{error}</p>}
      {result && <ImportSummary {...result} returnTo={button} onOpen={() => router.push(`/couples/${result.project.id}`)} onClose={() => setResult(null)} />}
    </div>
  );
}

type SummaryProps = ImportResult & { fromJson: boolean; returnTo: RefObject<HTMLButtonElement | null>; onOpen: () => void; onClose: () => void };

const count = (n: number) => `${n} photo${n === 1 ? "" : "s"}`;

/** What an import brought in, and what it could not. */
function ImportSummary({ project, missingPhotos, missingImages, fromJson, returnTo, onOpen, onClose }: SummaryProps) {
  const names = [project.couple?.bride?.short, project.couple?.groom?.short].filter(Boolean).join(" & ") || "a couple";
  const missing = missingPhotos.length;
  const lost = missingImages.length;
  // Tab stays in the summary; Escape closes it wherever the focus is
  const box = useDialog(onClose, returnTo);
  return (
    <div className="modal modal-open text-left" role="dialog" aria-modal="true" aria-labelledby="import-title">
      <div ref={box} className="modal-box">
        <h2 id="import-title" className="text-lg font-medium">{`Imported ${names}`}</h2>
        <div className="flex flex-col gap-2 py-3 text-body">
          <p>{`${count(project.photos?.length ?? 0)} imported.`}</p>
          {missing > 0 && (
            <>
              <p>{`${count(missing)} ${missing === 1 ? "is" : "are"} missing: ${missing === 1 ? "it was" : "they were"} not in the file. Add ${missing === 1 ? "it" : "them"} in the Photos tab.`}</p>
              <ul className="max-h-32 overflow-y-auto break-all pl-5 text-sm text-base-content/70 [list-style:disc]">
                {missingPhotos.map((f) => <li key={f}>{f}</li>)}
              </ul>
            </>
          )}
          {lost > 0 && (
            <>
              <p>
                {`${lost === 1 ? "1 QR code or map image is" : `${lost} QR code and map images are`} missing${fromJson ? ": a .json file carries no pictures" : ": not in the file"}. Upload ${lost === 1 ? "it" : "them"} again in the Details tab, under Events.`}
              </p>
              <ul className="max-h-32 overflow-y-auto break-all pl-5 text-sm text-base-content/70 [list-style:disc]">
                {missingImages.map((f) => <li key={f}>{f}</li>)}
              </ul>
            </>
          )}
        </div>
        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
          <button type="button" className="btn btn-primary" autoFocus onClick={onOpen}>Open couple</button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>
  );
}
