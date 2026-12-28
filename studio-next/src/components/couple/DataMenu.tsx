"use client";

import { useEffect, useRef, useState } from "react";
import { Database, Download, Loader2, Palette, Archive } from "lucide-react";
import { useCouple } from "@/components/couple/CoupleProvider";
import ThemeSwitchDialog from "@/components/couple/ThemeSwitchDialog";
import { useProject } from "@/hooks/useProject";
import { useThemes } from "@/hooks/useThemes";
import { projectsService } from "@/services/api/projects";
import { saveBlob } from "@/utils/download";

/** The couple page's data actions: download the data, with or without photos, and change theme. */
export default function DataMenu() {
  const { id, save, flush } = useCouple();
  const project = useProject(id).data;
  const themes = useThemes().data;
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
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
    setBusy(withPhotos ? "Preparing data and photos" : "Preparing data");
    setProgress(null);
    try {
      await flush(); // the file holds what is on screen
      const blob = await projectsService.downloadData(id, withPhotos, setProgress);
      saveBlob(blob, `${id}.${withPhotos ? "zip" : "json"}`);
    } catch (e) {
      setError((e as Error).message || "The download did not work.");
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const current = themes?.find((t) => t.id === project?.themeId);
  const item = "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-base-200 disabled:opacity-50";

  return (
    <div ref={root} className="relative flex flex-col items-end gap-1">
      <button type="button" className="btn btn-sm btn-outline gap-2" aria-haspopup="menu" aria-expanded={open} disabled={!!busy} onClick={() => setOpen((o) => !o)}>
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Database aria-hidden className="size-4" />}
        Data
      </button>
      {open && (
        <ul role="menu" className="absolute right-0 top-full z-30 mt-1 w-64 rounded-lg border border-base-300 bg-base-100 p-1 shadow-lg">
          <li role="none"><button role="menuitem" type="button" className={item} onClick={() => void download(false)}><Download aria-hidden className="size-4" />Download data</button></li>
          <li role="none"><button role="menuitem" type="button" className={item} onClick={() => void download(true)}><Archive aria-hidden className="size-4" />Download data and photos</button></li>
          <li role="none"><hr className="my-1 border-base-300" /></li>
          <li role="none"><button role="menuitem" type="button" className={item} disabled={!project || !current || !themes} onClick={() => { setOpen(false); setSwitching(true); }}><Palette aria-hidden className="size-4" />Change theme…</button></li>
        </ul>
      )}
      {busy && (
        <div role="status" className="flex items-center gap-2 text-xs text-base-content/70">
          {busy}…
          {progress !== null ? <progress className="progress w-24" value={Math.round(progress * 100)} max={100} aria-label="Download progress" /> : <progress className="progress w-24" aria-label="Download progress" />}
        </div>
      )}
      {error && <p role="alert" className="max-w-64 text-right text-xs text-error">{error}</p>}
      {switching && project && current && themes && (
        <ThemeSwitchDialog
          project={project}
          current={current}
          themes={themes}
          onClose={() => setSwitching(false)}
          onApply={(next) => {
            save({ themeId: next.themeId, pieces: next.pieces, themeHistory: next.themeHistory });
            void flush();
            setSwitching(false);
          }}
        />
      )}
    </div>
  );
}
