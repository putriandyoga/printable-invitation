"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { CircleCheck, CircleX, FileDown, LayoutTemplate } from "lucide-react";
import Alert from "@/components/Alert";
import { useCouple } from "@/components/couple/CoupleProvider";
import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorLoading } from "@/components/IndicatorLoading";
import { kindBadge } from "@/constants/pieceKinds";
import { noBleedNote, noBleedReason, optionsWithDefaults, paperOf, pieceEntry, sheetOf } from "@/engine/options.js";
import { resolveTexts } from "@/engine/project.js";
import { pieceWarnings } from "@/engine/warnings.js";
import { useRunExport, useSettings } from "@/hooks/useExports";
import { useProject } from "@/hooks/useProject";
import { queryKeys } from "@/hooks/queryKeys";
import type { ExportPieceResult } from "@/services/types/export";
import { getTheme } from "@/themes/registry";
import type { PieceModule, Project, ThemeEntry } from "@/themes/types";
import { paperLabel } from "@/utils/paper";
import CheckList, { type CheckGroup } from "./CheckList";
import FileList from "./FileList";

const card = "rounded-xl border border-base-300 bg-base-100 p-4 sm:p-5";
// The guide's troubleshooting entry for a missing PDF maker (Playwright's Chromium).
const BROWSER_HELP = "/guide/10-troubleshooting#the-pdf-maker-isnt-installed";

function paperFor(piece: PieceModule, project: Project) {
  const options = optionsWithDefaults(piece, pieceEntry(project, piece.id).options);
  return typeof piece.paperFor === "function" ? piece.paperFor(options) : piece.papers.find((p) => p.id === paperOf(piece, project));
}
// The paper as the sheet really prints, for the row's label (the white margin can turn it).
function sheetFor(piece: PieceModule, project: Project) {
  return sheetOf(piece, paperFor(piece, project), optionsWithDefaults(piece, pieceEntry(project, piece.id).options));
}

// What can be known before printing, without a browser: the piece's own limits and the
// warnings its render gives (sample texts, a missing date, a chosen photo that is gone).
function precheck(piece: PieceModule, project: Project, theme: ThemeEntry): string[] {
  const out = [...pieceWarnings(piece, project)];
  try {
    const paper = paperFor(piece, project);
    if (!paper) return out;
    const res = piece.render({
      project, theme, paper, lang: project.lang,
      texts: resolveTexts(theme.texts, project.lang, project.texts),
      options: optionsWithDefaults(piece, pieceEntry(project, piece.id).options),
      assetUrl: (f: string) => f,
    });
    out.push(...(res.warnings ?? []));
  } catch (e) {
    out.push(`This piece can't be drawn: ${e instanceof Error ? e.message : String(e)}`);
  }
  return out;
}

function bleedNote(piece: PieceModule, bleed: boolean) {
  if (piece.bleed === "own") return "Has its own bleed";
  if (!bleed) return null;
  return piece.bleed ? "With 3 mm bleed and crop marks" : `No bleed: ${noBleedReason(piece)}`;
}

// After a piece's export: where its file went, not the file's whole name (the PDFs list names it).
function savedNote(files: string[]) {
  const cmyk = files.some((f) => f.endsWith("-cmyk.pdf"));
  if (files.length <= 1) return "Saved. It is listed under PDFs.";
  return cmyk && files.length === 2 ? "Saved, with a CMYK copy. Both are listed under PDFs." : `Saved as ${files.length} PDFs. They are listed under PDFs.`;
}

/**
 * The Export tab: the ticked pieces with "Export all ticked" or one at a time, the RGB/CMYK and
 * bleed choices, "check before printing" per piece, and the couple's PDFs.
 */
export default function ExportPanel() {
  const { id, status, sending, flush } = useCouple();
  const qc = useQueryClient();
  const { data: project, isPending, error, refetch } = useProject(id);
  const settings = useSettings();
  const run = useRunExport(id);
  const [bleed, setBleed] = useState(false);
  const [cmyk, setCmyk] = useState(false);
  const [running, setRunning] = useState<string[]>([]);
  // each result remembers what it was made from, so "Exported" goes once that changes
  const [results, setResults] = useState<Record<string, ExportPieceResult & { made: string }>>({});
  const [summary, setSummary] = useState<{ files: number; failed: number } | null>(null);
  // the last export stopped because the latest changes couldn't be saved first
  const [unsaved, setUnsaved] = useState(false);

  const theme = project ? getTheme(project.themeId) : undefined;
  const ticked = useMemo(
    () => (project && theme ? theme.pieces.filter((p) => pieceEntry(project, p.id).inOrder) : []),
    [project, theme],
  );
  const prechecks = useMemo(() => {
    const out: Record<string, string[]> = {};
    if (project && theme) for (const p of ticked) out[p.id] = precheck(p, project, theme);
    return out;
  }, [ticked, project, theme]);

  if (isPending) return <IndicatorLoading text="Loading the order" />;
  if (error || !project) return <IndicatorError message={error?.message} onRetry={() => void refetch()} />;
  if (!theme) return <IndicatorError message={`The theme ${project.themeId} isn't installed, so its pieces can't be exported.`} />;

  // CMYK stays off until the studio knows whether Ghostscript is there
  const gsMissing = settings.data ? !settings.data.ghostscript.found : false;
  const cmykOff = !settings.data || gsMissing;
  const cmykOn = cmyk && !cmykOff;
  const busy = running.length > 0;
  // an edit only waiting is sent by the export itself; a save on its way has to finish first
  const saving = sending;
  const madeFrom = (updatedAt: string | undefined, b: boolean, c: boolean) => `${updatedAt}|${b}|${c}`;
  const conflict = status === "conflict";

  const exportPieces = async (pieces: string[]) => {
    setRunning(pieces);
    setSummary(null);
    setUnsaved(false);
    try {
      // The export prints the saved couple, so send what is still waiting first. If that save
      // fails (a conflict or an error), the PDF would not match the screen: stop here.
      if (!(await flush())) {
        setUnsaved(true);
        return;
      }
      // what this export is made from, read before a later edit can land
      const made = madeFrom(qc.getQueryData<Project>(queryKeys.project(id))?.updatedAt, bleed, cmykOn);
      const out = await run.mutateAsync({ pieces, cmyk: cmykOn, bleed });
      setResults((prev) => ({ ...prev, ...Object.fromEntries(out.results.map((r) => [r.pieceId, { ...r, made }])) }));
      setSummary({ files: out.files.length, failed: out.results.filter((r) => r.error).length });
    } catch {
      /* run.error shows it */
    } finally {
      setRunning([]);
    }
  };

  // a QR code or a map is replaced in Details, a photo in Photos
  const placeFiles: string[] = (project.events ?? []).flatMap((e: { qr?: string; map?: string }) => [e.qr, e.map]).filter((f: unknown): f is string => typeof f === "string" && !!f);
  const groups: CheckGroup[] = ticked.map((p) => {
    const last = results[p.id];
    // "exported without bleed" is already said beside the piece, so it isn't something to check
    const found = (last?.warnings ?? []).filter((w) => w !== noBleedNote(p));
    return { pieceId: p.id, name: p.name, warnings: [...new Set([...(prechecks[p.id] ?? []), ...found])], error: last?.error };
  });

  if (!ticked.length) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-base-300 p-8 text-center sm:p-12">
          <LayoutTemplate size={32} strokeWidth={1.5} className="text-base-content/60" />
          <div className="space-y-2">
            <p className="text-base font-medium">No pieces in this order yet</p>
            <p className="text-body text-base-content/70">Tick the pieces this couple ordered in the Pieces tab, then export them here.</p>
          </div>
          <Link href="?tab=pieces" scroll={false} className="btn btn-sm btn-primary mt-2">Go to Pieces</Link>
        </div>
        <section aria-labelledby="files-title" className={card}>
          <h2 id="files-title" className="mb-3 text-base font-medium">PDFs</h2>
          <FileList id={id} canOpenFolder={!!settings.data?.canOpenFolder} />
        </section>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,22rem)]">
      <div className="flex min-w-0 flex-col gap-6">
        <section aria-labelledby="order-title" className={card}>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-base-300 pb-3">
            <h2 id="order-title" className="text-lg font-medium">Pieces in this order</h2>
            <span className="text-xs text-base-content/70">{`${ticked.length} ticked`}</span>
          </div>

          <fieldset className="mb-4 flex flex-col gap-3">
            <legend className="sr-only">Export choices</legend>
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" className="checkbox checkbox-sm mt-0.5" checked={bleed} onChange={(e) => setBleed(e.target.checked)} />
              <span>
                Add 3 mm bleed and crop marks
                <span className="block text-xs text-base-content/70">For pieces printed one to a page. Sheets of small cards and the banner keep their own layout.</span>
              </span>
            </label>
            <label className={`flex items-start gap-3 text-sm ${cmykOff ? "cursor-not-allowed text-base-content/60" : "cursor-pointer"}`}>
              <input
                type="checkbox"
                className="checkbox checkbox-sm mt-0.5"
                checked={cmykOn}
                disabled={cmykOff}
                aria-describedby="cmyk-hint"
                onChange={(e) => setCmyk(e.target.checked)}
              />
              <span>
                Also make a CMYK copy
                <span id="cmyk-hint" className="block text-xs text-base-content/70">
                  {settings.isPending ? (
                    "Checking for Ghostscript, which makes the CMYK copy…"
                  ) : !settings.data ? (
                    <>
                      The studio couldn&apos;t check for Ghostscript, so CMYK is off for now.{" "}
                      <button type="button" className="link" onClick={() => void settings.refetch()}>Check again</button>
                    </>
                  ) : gsMissing ? (
                    <>Install Ghostscript to export CMYK. <Link href="/settings" className="link">See Settings</Link>.</>
                  ) : (
                    "For a print shop that asks for CMYK. The RGB PDF is always made."
                  )}
                </span>
              </span>
            </label>
          </fieldset>

          <ul className="flex flex-col divide-y divide-base-300 rounded-lg border border-base-300">
            {ticked.map((p) => {
              const paper = sheetFor(p, project);
              const last = results[p.id];
              const note = bleedNote(p, bleed);
              const mine = running.includes(p.id);
              const done = !!last && !last.error && !mine && last.made === madeFrom(project.updatedAt, bleed, cmykOn);
              return (
                <li key={p.id} aria-label={p.name} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {p.name}
                      {kindBadge(p) && <span className="badge badge-xs badge-outline font-normal">{kindBadge(p)}</span>}
                    </p>
                    <p className="mt-0.5 text-xs text-base-content/70">
                      {paper ? paperLabel(paper) : "No paper"}
                      {note && ` · ${note}`}
                    </p>
                    {last && !mine && (
                      <p className={`mt-1 flex items-center gap-1 text-xs ${last.error ? "text-error" : "text-base-content/70"}`}>
                        {last.error && <CircleX aria-hidden className="size-3.5 shrink-0" />}
                        {last.error ? "Export failed" : savedNote(last.files)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm btn-outline border-base-300 ${done ? "text-success" : ""}`}
                    disabled={busy || saving || conflict}
                    aria-label={`Export ${p.name}`}
                    title={done ? "Exported. Export it again" : undefined}
                    onClick={() => void exportPieces([p.id])}
                  >
                    {mine ? <span aria-hidden className="loading loading-spinner loading-xs" /> : done ? <CircleCheck aria-hidden className="size-4" /> : <FileDown aria-hidden className="size-4" />}
                    {mine ? "Exporting" : done ? "Exported" : "Export"}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || saving || conflict}
              onClick={() => void exportPieces(ticked.map((p) => p.id))}
            >
              {busy && running.length > 1 ? <span className="loading loading-spinner loading-sm" /> : <FileDown aria-hidden className="size-4" />}
              {`Export all ticked (${ticked.length})`}
            </button>
            <span role="status" className="text-sm text-base-content/70">
              {busy
                ? `Exporting ${running.length === 1 ? "1 piece" : `${running.length} pieces`}. Large pieces can take a minute.`
                : saving ? "Saving the latest changes first…" : ""}
            </span>
          </div>
          {conflict && <div className="mt-4"><Alert tone="warning" title="Reload before exporting">This couple was changed in another tab. Reload it at the top of the page, then export.</Alert></div>}
          {unsaved && !conflict && !busy && status === "error" && (
            <div className="mt-4">
              <Alert tone="error" title="Not exported: the latest changes aren't saved">
                The PDF would not match the screen, so nothing was exported. Use &quot;Try again&quot; beside &quot;Not saved&quot; at the top of the page (if the black window was closed, double-click start.bat first), then export.
              </Alert>
            </div>
          )}
          {run.error && !busy && (
            <div className="mt-4">
              {(run.error as { code?: string }).code === "browser_missing" ? (
                <Alert tone="error" title="The PDF maker isn't installed">
                  {run.error.message}{" "}
                  <Link href={BROWSER_HELP} className="link">How to fix this</Link>
                </Alert>
              ) : (
                <Alert tone="error" title="The export didn't finish">{run.error.message}</Alert>
              )}
            </div>
          )}
          {summary && !busy && !run.error && (
            <div className="mt-4">
              <Alert tone={summary.failed ? "warning" : "success"} title={summary.failed ? `${summary.failed} ${summary.failed === 1 ? "piece" : "pieces"} failed` : "Export finished"}>
                {summary.files === 1 ? "1 PDF saved. It is listed below." : `${summary.files} PDFs saved. They are listed below.`}
              </Alert>
            </div>
          )}
        </section>

        <section aria-labelledby="files-title" className={card}>
          <h2 id="files-title" className="mb-3 text-base font-medium">PDFs</h2>
          <FileList id={id} canOpenFolder={!!settings.data?.canOpenFolder} />
        </section>
      </div>

      <aside className={`${card} lg:sticky lg:top-4 lg:self-start`}>
        <CheckList groups={groups} placeFiles={placeFiles} />
      </aside>
    </div>
  );
}
