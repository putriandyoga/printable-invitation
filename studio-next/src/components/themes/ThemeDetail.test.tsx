import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTheme } from "@/themes/registry";
import type { PieceModule, Project } from "@/themes/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/preview/useThemeFonts", () => ({ useThemeFonts: () => "ready" }));
const drawn = new Map<string, Project>();
vi.mock("@/components/preview/PiecePreview", () => ({
  default: ({ piece, project, bare }: { piece: PieceModule; project: Project; bare?: boolean }) => {
    drawn.set(piece.id, project);
    return <div data-testid="preview" data-bare={String(!!bare)}>{piece.id}</div>;
  },
  PreviewSkeleton: () => <div data-testid="skeleton" />,
}));

import ThemeDetail from "./ThemeDetail";

const kawung = getTheme("kawung")!;
beforeEach(() => drawn.clear());

describe("ThemeDetail", () => {
  it("draws every piece with the sample couple in this theme, and offers to use it", () => {
    render(<ThemeDetail id="kawung" />);
    expect(screen.getAllByTestId("preview")).toHaveLength(kawung.pieces.length);
    for (const piece of kawung.pieces) expect(screen.getByRole("heading", { name: piece.name })).toBeInTheDocument();
    const project = drawn.get(kawung.pieces[0].id)!;
    expect(project.themeId).toBe("kawung");
    expect(project.couple.bride.short).toBe("Putri");
    expect(screen.getByRole("link", { name: "Use this theme" })).toHaveAttribute("href", "/couples/new?theme=kawung");
  });

  it("flips the preview stock", async () => {
    render(<ThemeDetail id="kawung" />);
    const group = screen.getByRole("radiogroup", { name: "Card stock" });
    expect(within(group).getByRole("radio", { name: kawung.stocks[0].label })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(within(group).getByRole("radio", { name: kawung.stocks[1].label }));
    const piece = kawung.pieces[0];
    expect(drawn.get(piece.id)!.pieces[piece.id].options.stock).toBe(kawung.stocks[1].id);
  });

  it("draws a piece only once it is scrolled near", () => {
    const seen: ((e: { isIntersecting: boolean }[]) => void)[] = [];
    vi.stubGlobal("IntersectionObserver", class {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) { seen.push(cb); }
      observe() {}
      disconnect() {}
    });
    render(<ThemeDetail id="kawung" />);
    expect(screen.queryByTestId("preview")).not.toBeInTheDocument();
    act(() => seen[0]([{ isIntersecting: true }]));
    expect(screen.getAllByTestId("preview")).toHaveLength(1);
  });

  it("says so for an unknown theme", () => {
    render(<ThemeDetail id="nope" />);
    expect(screen.getByText("Theme not found")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back to themes" })).toBeInTheDocument();
  });

  it("shows each piece's skeleton until it is scrolled near", () => {
    const seen: ((e: { isIntersecting: boolean }[]) => void)[] = [];
    vi.stubGlobal("IntersectionObserver", class {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) { seen.push(cb); }
      observe() {}
      disconnect() {}
    });
    render(<ThemeDetail id="kawung" />);
    expect(screen.getAllByTestId("skeleton")).toHaveLength(kawung.pieces.length);
    act(() => seen[0]([{ isIntersecting: true }]));
    expect(screen.getAllByTestId("skeleton")).toHaveLength(kawung.pieces.length - 1);
    vi.unstubAllGlobals();
  });

  it("notes the pieces that keep their own card colours when another stock is picked", async () => {
    const sunflower = getTheme("sunflower")!;
    const own = sunflower.pieces.filter((p) => !p.options.some((o) => o.key === "stock"));
    expect(own.length).toBeGreaterThan(0);
    render(<ThemeDetail id="sunflower" />);
    expect(screen.queryByText("This piece keeps its own card colours.")).not.toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Card stock" })).getByRole("radio", { name: sunflower.stocks[1].label }));
    expect(screen.getAllByText("This piece keeps its own card colours.")).toHaveLength(own.length);
  });
});
