"use client";

import { useEffect } from "react";
import { ensureThemeFonts } from "@/engine/renderPages.js";

// Adds each theme's font stylesheet once. Until it loads (or if it fails) names use the serif fallback.
export function useThemeFonts(hrefs: (string | undefined)[]) {
  const key = hrefs.filter(Boolean).join("|");
  useEffect(() => {
    // linked the way the drawings link them, so a stylesheet that fails is unlinked and tried again
    for (const href of key.split("|").filter(Boolean)) void ensureThemeFonts(href);
  }, [key]);
}

export const fontStack = (displayFont?: string) => (displayFont ? `${displayFont}, serif` : "serif");
