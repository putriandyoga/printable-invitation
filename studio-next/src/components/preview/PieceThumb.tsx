"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileImage } from "lucide-react";
import { assetUrl, renderPages } from "@/engine/renderPages.js";
import type { PieceModule, Project, ThemeEntry } from "@/themes/types";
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

const contentKey = (p: Project) => JSON.stringify({ ...p, updatedAt: undefined });

/** The first page of a piece, small, for the piece list. Redrawn a little after edits settle. */
export default function PieceThumb({ piece, project, theme }: { piece: PieceModule; project: Project; theme: ThemeEntry }) {
  const [page, setPage] = useState<DrawnPage | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(project);
  const first = useRef(true);
  const key = useMemo(() => contentKey(project), [project]);
  useEffect(() => {
    latest.current = project;
  }, [project]);

  useEffect(() => {
    let live = true;
    const delay = first.current ? 0 : THUMB_DELAY;
    first.current = false;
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
          }
        } catch {
          if (live) setFailed(true);
        }
      });
    }, delay);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key, piece, theme]);

  return (
    <div aria-hidden className="pointer-events-none flex size-14 shrink-0 items-center justify-center overflow-hidden rounded bg-base-200 p-1">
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
