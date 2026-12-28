"use client";

import { useEffect, useRef, useState } from "react";
import { assetUrl, renderPages } from "@/engine/renderPages.js";
import { optionsWithDefaults, pieceEntry } from "@/engine/options.js";
import { photoWarnings } from "@/engine/photoWarnings.js";
import { getTheme } from "@/themes/registry";
import type { Project } from "@/themes/types";

type Props = { project: Project | null; error: string | null; pieceId: string; paperId?: string; bleed: boolean };

type PrintWindow = Window & { __printReady?: { warnings: string[]; pages: number }; __printWarnings?: string[]; __printError?: string };

// The print page's own css, as the old studio's print.html had it. The studio's styles are not
// loaded here, so nothing but the piece decides how a page looks.
const PRINT_CSS = `
html, body { margin: 0; padding: 0; background: #fff; }
#out .page { overflow: hidden; break-after: page; }
#out .page:last-child { break-after: auto; }
#out .page > svg { display: block; }
#error { font: 16px system-ui, sans-serif; color: #8a1c1c; padding: 16px; }
`;

/**
 * Draws every page of the piece with the original photos, then sets window.__printReady =
 * {warnings, pages} (the export waits for it) or window.__printError.
 */
export default function PrintView({ project, error, pieceId, paperId, bleed }: Props) {
  const out = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (started.current || !out.current) return;
    started.current = true;
    const w = window as PrintWindow;
    const fail = (message: string) => {
      w.__printError = message;
      setFailure(message);
    };
    if (!project) return fail(error || "That couple doesn't exist");
    const theme = getTheme(project.themeId);
    if (!theme) return fail(`The theme ${project.themeId} isn't installed`);
    const el = out.current;
    (async () => {
      const result = await renderPages(el, {
        piece: pieceId, project, theme, paperId, bleed, measure: true,
        assetUrl: (file: string) => assetUrl(project.id, file),
      });
      if (!result.pages.length) throw new Error("The piece has no pages to print");
      const piece = theme.pieces.find((p) => p.id === pieceId);
      const options = optionsWithDefaults(piece, pieceEntry(project, pieceId).options);
      const page = document.createElement("style");
      page.textContent = `@page { size: ${result.pages[0].w}mm ${result.pages[0].h}mm; margin: 0 }`;
      document.head.appendChild(page);
      const warnings = [...new Set([...result.warnings, ...photoWarnings(project, piece, options, result.photos)])];
      w.__printWarnings = warnings;
      w.__printReady = { warnings, pages: result.pages.length };
    })().catch((e: unknown) => {
      if (el) el.textContent = "";
      fail(e instanceof Error ? e.message : String(e));
    });
  }, [project, error, pieceId, paperId, bleed]);

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div id="out" ref={out} />
      {failure && <div id="error">{failure}</div>}
    </>
  );
}
