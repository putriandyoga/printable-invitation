"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Download, FileJson, Loader2, Archive } from "lucide-react";
import { useCouple } from "@/components/couple/CoupleProvider";
import { projectsService } from "@/services/api/projects";
import { saveBlob } from "@/utils/download";

/** The couple page's Back up menu: the couple's file, with or without its photos (a backup, or to move it to another computer). */
const BACKUP_NOTE = "Keep a copy safe, or move the couple to another computer with Import a couple on the Couples page. PDFs are not included.";

export default function DataMenu() {
  const { id, flush } = useCouple();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const download = async (withPhotos: boolean) => {
    setOpen(false);
    setError("");
    setBusy(withPhotos ? "Preparing the file and photos" : "Preparing the file");
    setProgress(null);
    try {
      // The file holds the saved couple. If the latest edits can't be saved, it would hold an
      // older copy than the screen: stop, as the export does.
      if (!(await flush())) {
        setError("Not downloaded: the latest changes aren't saved. See the message at the top of the page, then download again.");
        return;
      }
      const blob = await projectsService.downloadData(id, withPhotos, setProgress);
      saveBlob(blob, `${id}.${withPhotos ? "zip" : "json"}`);
    } catch (e) {
      setError((e as Error).message || "The download did not work.");
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const noteId = useId();
  const item = "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-base-200 disabled:opacity-50";

  return (
    <div ref={root} className="relative flex flex-col items-end gap-1">
      <button type="button" className="btn btn-sm btn-outline gap-2" aria-haspopup="menu" aria-expanded={open} disabled={!!busy} onClick={() => setOpen((o) => !o)}>
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />}
        Back up
        <ChevronDown aria-hidden className="size-3.5" />
      </button>
      {open && (
        <ul role="menu" aria-label="Back up this couple" aria-describedby={noteId} className="absolute right-0 top-full z-30 mt-1 w-80 rounded-lg border border-base-300 bg-base-100 p-1 shadow-lg">
          <li role="none" id={noteId} className="px-3 pt-2 pb-1 text-xs text-base-content/70">{BACKUP_NOTE}</li>
          <li role="none"><button role="menuitem" type="button" className={item} onClick={() => void download(false)}><FileJson aria-hidden className="size-4" />Download the couple file (.json)</button></li>
          <li role="none"><button role="menuitem" type="button" className={item} onClick={() => void download(true)}><Archive aria-hidden className="size-4" />Download the file and photos (.zip)</button></li>
        </ul>
      )}
      {busy && (
        <div role="status" className="flex items-center gap-2 text-xs text-base-content/70">
          {busy}…
          {progress !== null ? <progress className="progress w-24" value={Math.round(progress * 100)} max={100} aria-label="Download progress" /> : <progress className="progress w-24" aria-label="Download progress" />}
        </div>
      )}
      {error && <p role="alert" className="max-w-64 text-right text-xs text-error">{error}</p>}
    </div>
  );
}
