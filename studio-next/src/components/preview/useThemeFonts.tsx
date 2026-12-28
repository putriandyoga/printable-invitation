"use client";

import { useEffect, useState } from "react";
import { ensureThemeFonts } from "@/engine/renderPages.js";

export type FontsStatus = "loading" | "ready";

const settled = new Set<string>();

/**
 * Links a theme's font stylesheet once per theme and says when it and the fonts in use have
 * loaded. A font that fails to load still ends in "ready": the pieces fall back to their
 * serif and the preview is drawn anyway.
 */
export function useThemeFonts(href: string | undefined): FontsStatus {
  const [done, setDone] = useState<string | null>(href && settled.has(href) ? href : null);
  useEffect(() => {
    if (!href || settled.has(href)) return;
    let live = true;
    void (async () => {
      await ensureThemeFonts(href);
      if (typeof document !== "undefined" && document.fonts) await document.fonts.ready;
      settled.add(href);
      if (live) setDone(href);
    })();
    return () => {
      live = false;
    };
  }, [href]);
  return !href || done === href || settled.has(href) ? "ready" : "loading";
}
