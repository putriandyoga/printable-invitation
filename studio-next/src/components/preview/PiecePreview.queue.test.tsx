import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PieceModule, Project, ThemeEntry } from "@/themes/types";

// renderPages answers only when the test says so
const calls: { piece: string; finish: () => void }[] = [];
vi.mock("@/engine/renderPages.js", () => ({
  assetUrl: () => "",
  renderPages: (stage: HTMLElement, { piece }: { piece: PieceModule }) =>
    new Promise((resolve) => {
      calls.push({
        piece: piece.id,
        finish: () => {
          stage.appendChild(document.createElement("div"));
          resolve({ pages: [{ w: 100, h: 100 }], warnings: [] });
        },
      });
    }),
}));

import PiecePreview, { PreviewSkeleton } from "./PiecePreview";

const theme = { id: "t", name: "T", fontsHref: "", stocks: [], pieces: [] } as unknown as ThemeEntry;
const project: Project = { id: "x", themeId: "t", lang: "en", events: [], photos: [], pieces: {}, texts: {} };
const pieceOf = (id: string) => ({ id, name: id, kind: "extra", supports: {}, papers: [{ id: "a4", w: 100, h: 100 }], bleed: false, stocks: [], options: [], textKeys: [], render: () => ({ pages: [] }) }) as unknown as PieceModule;

afterEach(() => { calls.length = 0; });

describe("PiecePreview in the gallery (bare)", () => {
  it("draws one preview at a time, so a page of them doesn't stall scrolling", async () => {
    render(<>{["a", "b", "c"].map((id) => <PiecePreview key={id} project={project} theme={theme} piece={pieceOf(id)} bare />)}</>);
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    expect(calls.map((c) => c.piece)).toEqual(["a"]);
    await act(async () => { calls[0].finish(); await new Promise((r) => setTimeout(r, 10)); });
    expect(calls.map((c) => c.piece)).toEqual(["a", "b"]);
    await act(async () => { calls[1].finish(); await new Promise((r) => setTimeout(r, 10)); });
    await act(async () => { calls[2].finish(); await new Promise((r) => setTimeout(r, 10)); });
    expect(screen.getAllByRole("img")).toHaveLength(3);
  });

  it("keeps the room of the page-count line before and after drawing, so the card keeps its height", async () => {
    const { container: skeleton } = render(<PreviewSkeleton piece={pieceOf("s")} project={project} />);
    expect(skeleton.querySelectorAll("[data-caption]")).toHaveLength(1);
    const { container } = render(<PiecePreview project={project} theme={theme} piece={pieceOf("d")} bare />);
    expect(container.querySelectorAll("[data-caption]")).toHaveLength(1);
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); calls.at(-1)!.finish(); await new Promise((r) => setTimeout(r, 10)); });
    await screen.findByRole("img");
    // one page: the line stays, empty
    expect(container.querySelectorAll("[data-caption]")).toHaveLength(1);
    expect(container.querySelector("[data-caption]")!.className).toBe(skeleton.querySelector("[data-caption]")!.className);
  });
});
