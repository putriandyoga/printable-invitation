"use client";

import { useEffect } from "react";

// Adds each theme's font stylesheet once. Until it loads (or if it fails) names use the serif fallback.
export function useThemeFonts(hrefs: (string | undefined)[]) {
  const key = hrefs.filter(Boolean).join("|");
  useEffect(() => {
    for (const href of key.split("|").filter(Boolean)) {
      if (document.head.querySelector(`link[rel="stylesheet"][href="${CSS.escape(href)}"]`)) continue;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      document.head.appendChild(link);
    }
  }, [key]);
}

export const fontStack = (displayFont?: string) => (displayFont ? `${displayFont}, serif` : "serif");
