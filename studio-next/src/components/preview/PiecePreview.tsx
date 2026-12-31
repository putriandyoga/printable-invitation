"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, TriangleAlert } from "lucide-react";
import { assetUrl, renderPages } from "@/engine/renderPages.js";
import { optionsWithDefaults, paperOf, pieceEntry } from "@/engine/options.js";
import { pieceWarnings } from "@/engine/warnings.js";
import type { PieceModule, Project, ThemeEntry } from "@/themes/types";
import { QUEUED_CAP_MS, enqueueDrawing } from "./drawQueue";
import PageView, { type DrawnPage, type Zoom } from "./PageView";
import type { FontsStatus } from "./useThemeFonts";

const PREVIEW_DELAY = 250;

type Props = {
  project: Project;
  theme: ThemeEntry;
  piece: PieceModule;
  /** From useThemeFonts: the preview says so while the theme's fonts load. */
  fonts?: FontsStatus;
  /** Smaller toolbar, for the Texts tab. */
  compact?: boolean;
  /** Only the first page, with no toolbar or warnings, for the theme gallery. */
  bare?: boolean;
  /** At "Fit to width", the most of the window's height a page may take (vh): a tall page is narrowed to it. */
  maxVh?: number;
};

// Height a bare preview may take: a tall banner is narrowed to fit it.
const BARE_MAX_PX = 440;
const MM_PX = 96 / 25.4;

/** The size the piece's first page will have, known before it is drawn (null if unknown). */
export function expectedPage(piece: PieceModule, project: Project): { w: number; h: number } | null {
  try {
    const options = optionsWithDefaults(piece, pieceEntry(project, piece.id).options);
    const paper = typeof piece.paperFor === "function" ? piece.paperFor(options) : piece.papers.find((p) => p.id === paperOf(piece, project));
    const w = Number(paper?.w);
    const h = Number(paper?.h);
    return w > 0 && h > 0 ? { w, h } : null;
  } catch {
    return null;
  }
}

// The page's box while it is drawn, at the size the drawing will take, so nothing moves when it
// arrives. maxPx caps its height (the gallery's bare previews).
function Reserve({ size, maxPx, maxVh, children }: { size: { w: number; h: number } | null; maxPx?: number; maxVh?: number; children?: ReactNode }) {
  if (!size) return <div className="flex min-h-64 flex-col items-center justify-center">{children}</div>;
  const maxWidth = maxPx ? Math.min(size.w * MM_PX, (maxPx * size.w) / size.h) : maxVh ? vhWidth(size, maxVh, `${size.w}mm`) : `${size.w}mm`;
  return (
    <div className="mx-auto flex w-full flex-col items-center justify-center rounded-sm bg-base-100/60" style={{ maxWidth, aspectRatio: `${size.w} / ${size.h}` }}>
      {children}
    </div>
  );
}

/** The width at which a page is maxVh of the window high, and never wider than `limit`. */
export function vhWidth(size: { w: number; h: number }, maxVh: number, limit = "100%") {
  return `min(${limit}, calc(${maxVh}vh * ${size.w} / ${size.h}))`;
}

// The line under a bare preview ("First of 3 pages"). It keeps its room when empty, and the
// skeleton has it too, so a card keeps its height when its drawing arrives.
const CAPTION = "h-4 text-xs leading-4 text-base-content/70";

/** What a bare (gallery) preview shows before it is mounted: its box at the page's size. */
export function PreviewSkeleton({ piece, project }: { piece: PieceModule; project: Project }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-64 flex-col justify-center overflow-hidden rounded-lg bg-base-200 p-4">
        <Reserve size={expectedPage(piece, project)} maxPx={BARE_MAX_PX} />
      </div>
      <p data-caption aria-hidden className={CAPTION} />
    </div>
  );
}

type Drawn = { pages: DrawnPage[]; warnings: string[]; total: number };

// The project without its save stamp: a save that lands changes nothing on the page.
const contentKey = (p: Project) => JSON.stringify({ ...p, updatedAt: undefined });

/**
 * The live preview of one piece: every page drawn by the engine (as the print route draws it,
 * with the screen-size photos), a page switcher, a zoom toggle and the "check before printing"
 * list. Edits redraw it 250 ms after the last one. Give it key={piece.id} so a new piece starts
 * fresh.
 */
export default function PiecePreview({ project, theme, piece, fonts = "ready", compact = false, bare = false, maxVh }: Props) {
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<Zoom>("fit");
  const [bleed, setBleed] = useState(false);
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(project);
  const token = useRef(0);
  const first = useRef(true);
  const key = useMemo(() => contentKey(project), [project]);
  useEffect(() => {
    latest.current = project;
  }, [project]);

  useEffect(() => {
    const my = ++token.current;
    const delay = first.current ? 0 : PREVIEW_DELAY;
    first.current = false;
    let live = true;
    const draw = async () => {
      if (!live || my !== token.current) return;
      setBusy(true);
      const stage = document.createElement("div");
      const p = structuredClone(latest.current);
      try {
        const out = await renderPages(stage, {
          piece, project: p, theme, bleed, maxPages: bare ? 1 : undefined, capMs: bare ? QUEUED_CAP_MS : undefined,
          assetUrl: (file: string) => assetUrl(p.id, file, { preview: true }),
        });
        if (my !== token.current) return;
        const nodes = [...stage.children] as HTMLElement[];
        setDrawn({
          pages: nodes.map((node, i) => ({ node, w: out.pages[i].w, h: out.pages[i].h, label: out.pages[i].label })),
          warnings: out.warnings,
          total: out.pages.length,
        });
        setError(null);
      } catch (e) {
        if (my !== token.current) return;
        setError(e instanceof Error ? e.message : String(e));
      }
      setBusy(false);
    };
    // the gallery's previews wait their turn with the thumbnails (see drawQueue)
    const timer = setTimeout(() => void (bare ? enqueueDrawing(draw) : draw()), delay);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key, piece, theme, bleed, bare, attempt]);

  const pages = drawn?.pages ?? [];
  const current = Math.min(index, Math.max(0, pages.length - 1));
  const page = pages[current];
  const warnings = [...new Set([...pieceWarnings(piece, project), ...(drawn?.warnings ?? [])])];
  const status = fonts === "loading" ? "Loading the theme's fonts…" : drawn ? "Updating the preview…" : "Drawing the preview…";
  const pageName = (i: number) => [`Page ${i + 1}`, pages[i]?.label].filter(Boolean).join(", ");

  const errorBox = error && (
    <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
      <AlertCircle aria-hidden className="size-7 text-error" />
      <p className="font-medium">The preview couldn&apos;t be drawn</p>
      <p className="max-w-md text-sm text-base-content/70">{error}</p>
      <button type="button" className="btn btn-sm btn-outline" onClick={() => setAttempt((n) => n + 1)}>
        <RefreshCw className="size-4" /> Try again
      </button>
    </div>
  );
  const size = expectedPage(piece, project);
  const loading = (
    <Reserve size={size} maxPx={bare ? BARE_MAX_PX : undefined} maxVh={maxVh}>
      <span className="flex flex-col items-center gap-2 p-4 text-center text-sm text-base-content/70">
        <span className="loading loading-dots loading-md" aria-hidden />
        {status}
      </span>
    </Reserve>
  );
  const empty = <p className="py-10 text-center text-sm text-base-content/70">This piece has no pages to show with these options.</p>;

  if (bare) {
    const total = drawn?.total ?? 0;
    return (
      <section aria-label={`Preview of ${piece.name}`} className="flex min-w-0 flex-col gap-2">
        <div aria-busy={busy} className="flex min-h-64 flex-col justify-center overflow-hidden rounded-lg bg-base-200 p-4">
          {errorBox || (page ? (
            <div className={`mx-auto w-full transition-opacity ${busy ? "opacity-60" : ""}`} style={{ maxWidth: Math.min(page.w * MM_PX, (BARE_MAX_PX * page.w) / page.h) }}>
              <PageView page={page} zoom="fit" label={`${piece.name}, page 1 of ${total}`} />
            </div>
          ) : drawn ? empty : loading)}
        </div>
        <p data-caption className={CAPTION}>{total > 1 && !error ? `First of ${total} pages` : ""}</p>
      </section>
    );
  }

  return (
    <section aria-label={`Preview of ${piece.name}`} className="flex min-w-0 flex-col gap-3">
      {warnings.length > 0 && (
        <div role="status" className="alert alert-warning alert-soft items-start">
          <TriangleAlert aria-hidden className="size-5 shrink-0" />
          <div className="min-w-0">
            <h3 className="font-medium">Check before printing</h3>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
              {warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Zoom" className="join">
          {([["fit", "Fit to width"], ["actual", "100%"]] as const).map(([z, label]) => (
            <button key={z} type="button" aria-pressed={zoom === z} onClick={() => setZoom(z)} className={`btn btn-xs join-item ${zoom === z ? "btn-neutral" : "bg-base-100"}`}>
              {label}
            </button>
          ))}
        </div>
        {piece.bleed === true && !compact && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="checkbox checkbox-xs" checked={bleed} onChange={(e) => setBleed(e.target.checked)} />
            Show 3 mm bleed and crop marks
          </label>
        )}
        <span role="status" className="flex items-center gap-2 text-xs text-base-content/70">
          {busy && (
            <>
              <span className="loading loading-spinner loading-xs" aria-hidden />
              {status}
            </>
          )}
          {!busy && drawn && `${pages.length} ${pages.length === 1 ? "page" : "pages"}`}
        </span>
      </div>

      {pages.length > 1 && (
        <nav aria-label="Pages" className="flex min-w-0 items-center gap-2">
          <button type="button" className="btn btn-xs btn-square btn-ghost" aria-label="Previous page" title="Previous page" disabled={current === 0} onClick={() => setIndex(current - 1)}>
            <ChevronLeft className="size-4" />
          </button>
          <div className="flex min-w-0 gap-1 overflow-x-auto py-0.5">
            {pages.map((p, i) => (
              <button
                key={i}
                type="button"
                aria-current={i === current ? "page" : undefined}
                aria-label={pageName(i)}
                title={pageName(i)}
                onClick={() => setIndex(i)}
                className={`btn btn-xs shrink-0 ${i === current ? "btn-neutral" : "btn-ghost"}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-xs btn-square btn-ghost" aria-label="Next page" title="Next page" disabled={current === pages.length - 1} onClick={() => setIndex(current + 1)}>
            <ChevronRight className="size-4" />
          </button>
          {page?.label && <span className="hidden shrink-0 truncate text-xs text-base-content/70 sm:inline">{page.label}</span>}
        </nav>
      )}

      <div
        aria-busy={busy}
        className={`relative min-h-64 rounded-xl border border-base-300 bg-base-200 p-3 sm:p-6 ${zoom === "actual" ? "max-h-[80vh] overflow-auto" : "overflow-hidden"}`}
      >
        {errorBox || (page ? (
          <div
            data-testid="preview-page"
            className={`transition-opacity ${busy ? "opacity-60" : ""} ${maxVh && zoom === "fit" ? "mx-auto" : ""}`}
            style={maxVh && zoom === "fit" ? { maxWidth: vhWidth(page, maxVh) } : undefined}
          >
            <PageView page={page} zoom={zoom} label={`${piece.name}, page ${current + 1} of ${pages.length}${page.label ? `: ${page.label}` : ""}`} />
          </div>
        ) : drawn ? empty : loading)}
      </div>
    </section>
  );
}
