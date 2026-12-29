"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileImage } from "lucide-react";
import { assetUrl, renderPages } from "@/engine/renderPages.js";
import type { PieceModule, Project } from "@/themes/types";
import type { ThemeEntry } from "@/themes/types";
import PageView, { type DrawnPage } from "./PageView";

const THUMB_DELAY = 1200;
const THUMB_CAP_MS = 4000;

// One thumbnail is drawn at a time, so opening the tab never stalls the page.
let queue: Promise<unknown> = Promise.resolve();
const enqueue = <T,>(job: () => Promise<T>) => {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
};

/**
 * What a piece's drawing can depend on: the project without its save stamp and without the other
 * pieces' entries (their ticks and options never change this piece), and without this piece's own
 * tick. Ticking a piece or setting another piece's option redraws no thumbnail.
 */
export function thumbKey(p: Project, pieceId: string) {
  const own = (p.pieces ?? {})[pieceId] as { inOrder?: boolean } | undefined;
  const { inOrder: _inOrder, ...rest } = own ?? {}; // eslint-disable-line @typescript-eslint/no-unused-vars
  return JSON.stringify({ ...p, updatedAt: undefined, pieces: own ? { [pieceId]: rest } : {} });
}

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

/**
 * The first page of a piece, small, for the piece list. Drawn only when it is in view, and
 * redrawn a little after an edit that can change it settles (see thumbKey).
 */
export default function PieceThumb({ piece, project, theme }: { piece: PieceModule; project: Project; theme: ThemeEntry }) {
  const [page, setPage] = useState<DrawnPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [drawnKey, setDrawnKey] = useState<string | null>(null);
  const [box, near] = useNearView<HTMLDivElement>();
  const latest = useRef(project);
  const key = useMemo(() => thumbKey(project, piece.id), [project, piece.id]);
  useEffect(() => {
    latest.current = project;
  }, [project]);

  const stale = drawnKey !== key;
  useEffect(() => {
    if (!near || !stale) return;
    let live = true;
    // the first drawing goes straight in the queue; a redraw waits for the edits to settle
    const timer = setTimeout(() => {
      void enqueue(async () => {
        if (!live) return;
        const stage = document.createElement("div");
        const p = structuredClone(latest.current);
        try {
          const out = await renderPages(stage, {
            piece, project: p, theme, maxPages: 1, capMs: THUMB_CAP_MS,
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
