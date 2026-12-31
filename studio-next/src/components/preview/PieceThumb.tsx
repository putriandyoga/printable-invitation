"use client";

import { memo, useEffect, useRef, useState } from "react";
import { FileImage } from "lucide-react";
import { assetUrl, renderPages } from "@/engine/renderPages.js";
import type { PieceModule, Project, ThemeEntry } from "@/themes/types";
import { drawKey as drawKeyOf } from "./drawKey";
import { QUEUED_CAP_MS, enqueueDrawing } from "./drawQueue";
import PageView, { type DrawnPage } from "./PageView";

const THUMB_DELAY = 1200;

// Is el on screen (or near it, in its scrolling list)? Without IntersectionObserver: always.
function useNearView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => setNear(entries.some((e) => e.isIntersecting)), { rootMargin: "120px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, near] as const;
}

type Props = {
  piece: PieceModule;
  project: Project;
  theme: ThemeEntry;
  /** drawKey(project, piece.id), when the list has worked it out already. */
  drawKey?: string;
};

/**
 * The first page of a piece, small, for the piece list. Drawn only when it is in view, and
 * redrawn a little after an edit that can change it settles (see drawKey).
 */
function PieceThumb({ piece, project, theme, drawKey }: Props) {
  const [page, setPage] = useState<DrawnPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [drawnKey, setDrawnKey] = useState<string | null>(null);
  const [box, near] = useNearView<HTMLDivElement>();
  const latest = useRef(project);
  const key = drawKey ?? drawKeyOf(project, piece.id);
  useEffect(() => {
    latest.current = project;
  }, [project]);

  const stale = drawnKey !== key;
  useEffect(() => {
    if (!near || !stale) return;
    let live = true;
    // the first drawing goes straight in the queue; a redraw waits for the edits to settle
    const timer = setTimeout(() => {
      void enqueueDrawing(async () => {
        if (!live) return;
        const stage = document.createElement("div");
        const p = structuredClone(latest.current);
        try {
          const out = await renderPages(stage, {
            piece, project: p, theme, maxPages: 1, capMs: QUEUED_CAP_MS,
            assetUrl: (file: string) => assetUrl(p.id, file, { preview: true }),
          });
          const node = stage.firstElementChild as HTMLElement | null;
          if (live) {
            setPage(node ? { node, w: out.pages[0].w, h: out.pages[0].h } : null);
            setFailed(!node);
            setDrawnKey(key);
          }
        } catch {
          if (live) {
            setFailed(true);
            setDrawnKey(key);
          }
        }
      });
    }, drawnKey === null ? 0 : THUMB_DELAY);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [near, stale, key, drawnKey, piece, theme]);

  return (
    <div ref={box} aria-hidden className="pointer-events-none flex size-14 shrink-0 items-center justify-center overflow-hidden rounded bg-base-200 p-1">
      {page ? (
        // a portrait page is narrowed so its whole height fits the square
        <div style={{ width: `${Math.min(1, page.w / page.h) * 100}%` }}>
          <PageView page={page} zoom="fit" />
        </div>
      ) : failed ? (
        <FileImage className="size-5 text-base-content/40" />
      ) : (
        <span className="skeleton size-full" />
      )}
    </div>
  );
}

/**
 * Renders again only when what its drawing depends on changes: a tick, or another piece's option,
 * leaves every other thumbnail alone. A project it skips differs only in what the drawing ignores.
 */
export const sameThumb = (a: Props, b: Props) =>
  a.piece === b.piece && a.theme === b.theme && (a.drawKey ?? drawKeyOf(a.project, a.piece.id)) === (b.drawKey ?? drawKeyOf(b.project, b.piece.id));

export default memo(PieceThumb, sameThumb);
