"use client";

import { Download, ExternalLink, FileText, FolderOpen } from "lucide-react";
import Alert from "@/components/Alert";
import { IndicatorEmpty } from "@/components/IndicatorEmptyData";
import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorLoading } from "@/components/IndicatorLoading";
import { useExportFiles, useRevealFile } from "@/hooks/useExports";
import { useProject } from "@/hooks/useProject";
import { exportsService } from "@/services/api/exports";
import { getTheme, listThemes } from "@/themes/registry";
import { describeExport } from "@/utils/exportName";
import { fileSize } from "@/utils/fileSize";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/**
 * The couple's exported PDFs, newest first: open in a new tab, download, or (on the studio's
 * own computer) show in the folder. Each is named by its piece and paper; the file name shows on
 * hover, and screen readers read it after them.
 */
export default function FileList({ id, canOpenFolder }: { id: string; canOpenFolder: boolean }) {
  const files = useExportFiles(id);
  const reveal = useRevealFile(id);
  const themeId = useProject(id).data?.themeId;
  const own = (themeId && getTheme(themeId)?.pieces) || [];
  const pieces = [...own, ...listThemes().flatMap((t) => t.pieces).filter((p) => !own.includes(p))];

  if (files.isPending) return <IndicatorLoading text="Loading files" />;
  if (files.error) return <IndicatorError message={files.error.message} onRetry={() => void files.refetch()} />;
  if (!files.data.length) {
    return <IndicatorEmpty icon={FileText} color="neutral" message="No PDFs yet" description="Export the ticked pieces and their PDFs appear here." />;
  }

  return (
    <div className="flex flex-col gap-3">
      {reveal.error && <Alert tone="error" title="Couldn't open the folder">{reveal.error.message}</Alert>}
      <ul className="flex flex-col divide-y divide-base-300 rounded-lg border border-base-300 bg-base-100">
        {files.data.map((f) => {
          const plain = describeExport(f.name, pieces);
          // what tells this file from the others, for the row and its buttons:
          // "Brochure, A4 landscape, CMYK, 13:01"
          const which = plain ? [plain, f.cmyk && "CMYK", f.bleed && "bleed", clock(f.modified)].filter(Boolean).join(", ") : f.name;
          return (
            <li key={f.name} aria-label={which} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
              <FileText aria-hidden className="size-5 shrink-0 text-base-content/60" />
              <div className="min-w-0 flex-1" title={f.name}>
                <p className="truncate text-sm font-medium">
                  {plain ?? f.name}
                  {plain && <span className="sr-only">{`. File name: ${f.name}`}</span>}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-base-content/70">
                  <span>{fileSize(f.size)}</span>
                  <span aria-hidden>·</span>
                  <span>{when(f.modified)}</span>
                  {f.cmyk && <span className="badge badge-xs badge-outline">CMYK</span>}
                  {f.bleed && <span className="badge badge-xs badge-outline">Bleed</span>}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <a className="btn btn-ghost btn-sm" href={exportsService.fileUrl(id, f.name)} target="_blank" rel="noreferrer" aria-label={`Open ${which}`}>
                  <ExternalLink aria-hidden className="size-4" /> Open
                </a>
                <a className="btn btn-ghost btn-sm" href={exportsService.fileUrl(id, f.name, { download: true })} download={f.name} aria-label={`Download ${which}`}>
                  <Download aria-hidden className="size-4" /> Download
                </a>
                {canOpenFolder && (
                  <button type="button" className="btn btn-ghost btn-sm" disabled={reveal.isPending} aria-label={`Open folder for ${which}`} onClick={() => reveal.mutate(f.name)}>
                    <FolderOpen aria-hidden className="size-4" /> Open folder
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
