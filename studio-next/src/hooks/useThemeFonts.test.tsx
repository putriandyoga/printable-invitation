import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ensureThemeFonts } from "@/engine/renderPages.js";
import { useThemeFonts } from "./useThemeFonts";

const linksOf = (href: string) => [...document.head.querySelectorAll('link[rel="stylesheet"]')].filter((l) => l.getAttribute("href") === href);
afterEach(() => {
  for (const l of document.head.querySelectorAll('link[rel="stylesheet"]')) l.remove();
});

describe("useThemeFonts (the couples list)", () => {
  it("a stylesheet it linked that fails is unlinked, so the next drawing loads it afresh instead of waiting it out", async () => {
    renderHook(() => useThemeFonts(["/themes/down/fonts.css"]));
    const [link] = linksOf("/themes/down/fonts.css");
    expect(link).toBeTruthy();
    // it fails before any drawing asked for it
    link.dispatchEvent(new Event("error"));
    await vi.waitFor(() => expect(link.isConnected).toBe(false));
    const { again } = await vi.waitFor(() => {
      const p = ensureThemeFonts("/themes/down/fonts.css");
      expect(linksOf("/themes/down/fonts.css")).toHaveLength(1);
      return { again: p };
    });
    linksOf("/themes/down/fonts.css")[0].dispatchEvent(new Event("load"));
    await again;
  });
});
