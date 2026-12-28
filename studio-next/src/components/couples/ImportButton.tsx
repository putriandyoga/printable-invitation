"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload } from "lucide-react";
import { projectsService } from "@/services/api/projects";

/** Brings in a couple from a project .json or a .zip made by "Download data and photos". */
export default function ImportButton() {
  const router = useRouter();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const pick = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file) return;
    setError("");
    setNote("");
    setBusy(true);
    setProgress(0);
    try {
      const { project, missingPhotos } = await projectsService.importFile(file, setProgress);
      await qc.invalidateQueries({ queryKey: ["projects"] });
      if (missingPhotos.length) setNote(`Imported, but ${missingPhotos.length} photo${missingPhotos.length > 1 ? "s were" : " was"} not in the file.`);
      router.push(`/couples/${project.id}`);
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
      <button type="button" className="btn btn-outline gap-2" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Upload aria-hidden className="size-4" />}
        Import
      </button>
      {busy && (
        <div role="status" className="flex items-center gap-2 text-xs text-base-content/70">
          Importing…
          <progress className="progress w-24" value={progress !== null ? Math.round(progress * 100) : undefined} max={100} aria-label="Import progress" />
        </div>
      )}
      {error && <p role="alert" className="max-w-72 text-right text-xs text-error">{error}</p>}
      {note && <p role="status" className="max-w-72 text-right text-xs text-base-content/70">{note}</p>}
    </div>
  );
}
