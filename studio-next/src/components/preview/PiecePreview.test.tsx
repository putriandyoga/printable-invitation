import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { getTheme } from "@/themes/registry";
import type { PieceModule, Project } from "@/themes/types";
import PiecePreview, { vhWidth } from "./PiecePreview";

// jsdom never loads stylesheets: no font link, so nothing waits for one.
const theme = { ...getTheme("sunflower")!, fontsHref: "" };
const project: Project = { id: "x", themeId: "sunflower", lang: "en", events: [], photos: [], pieces: {}, texts: {} };
const base = { id: "p", name: "Test piece", kind: "extra", supports: {}, papers: [{ id: "a4", w: 210, h: 297 }], bleed: false, stocks: [], options: [], textKeys: [] } as const;

describe("PiecePreview", () => {
  it("keeps the page's own size while it is drawn, so nothing moves when it arrives", async () => {
    const page = { w: 210, h: 297, svg: "<text>A</text>" };
    const piece = { ...base, render: () => ({ pages: [page] }) } as unknown as PieceModule;
    const { container } = render(<PiecePreview project={project} theme={theme} piece={piece} />);
    const box = [...container.querySelectorAll<HTMLElement>("div")].find((d) => d.style.aspectRatio === "210 / 297");
    expect(box).toBeTruthy();
    expect(box!.style.maxWidth).toBe("210mm");
    await screen.findByRole("img", { name: "Test piece, page 1 of 1" });
  });

  it("maxVh: at Fit to width a tall page is narrowed to that share of the window's height, not at 100%", async () => {
    const page = { w: 210, h: 297, svg: "<text>A</text>" };
    const piece = { ...base, render: () => ({ pages: [page] }) } as unknown as PieceModule;
    render(<PiecePreview project={project} theme={theme} piece={piece} maxVh={50} />);
    await screen.findByRole("img", { name: "Test piece, page 1 of 1" });
    expect(vhWidth({ w: 210, h: 297 }, 50)).toBe("min(100%, calc(50vh * 210 / 297))");
    const box = screen.getByTestId("preview-page");
    expect(box.style.maxWidth).toMatch(/^min\(100%, (calc\(50vh \* 210 \/ 297\)|35\.35\d*vh)\)$/);
    await userEvent.click(screen.getByRole("button", { name: "100%" }));
    expect(screen.getByTestId("preview-page").getAttribute("style") ?? "").not.toContain("vh");
  });

  it("is not redrawn by a tick or by another piece's option, only by its own", async () => {
    const render_ = vi.fn(() => ({ pages: [{ w: 210, h: 297, svg: "<text>A</text>" }] }));
    const piece = { ...base, render: render_ } as unknown as PieceModule;
    const { rerender } = render(<PiecePreview project={project} theme={theme} piece={piece} />);
    await screen.findByRole("img", { name: "Test piece, page 1 of 1" });
    expect(render_).toHaveBeenCalledTimes(1);
    rerender(<PiecePreview project={{ ...project, updatedAt: "t2", pieces: { p: { inOrder: true, options: {} }, menu: { inOrder: true, options: { gap: 8 } } } }} theme={theme} piece={piece} />);
    await new Promise((r) => setTimeout(r, 400));
    expect(render_).toHaveBeenCalledTimes(1);
    rerender(<PiecePreview project={{ ...project, pieces: { p: { inOrder: true, options: { gap: 2 } } } }} theme={theme} piece={piece} />);
    await waitFor(() => expect(render_).toHaveBeenCalledTimes(2));
  });

  it("shows a render error inline, with Try again", async () => {
    const piece = { ...base, render: () => { throw new Error("The menu needs at least one course"); } } as unknown as PieceModule;
    render(<PiecePreview project={project} theme={theme} piece={piece} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The preview couldn't be drawn");
    expect(screen.getByText("The menu needs at least one course")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("switches between pages", async () => {
    const page = (label: string) => ({ w: 210, h: 297, label, svg: `<text>${label}</text>` });
    const piece = { ...base, render: () => ({ pages: [page("Front"), page("Back")] }) } as unknown as PieceModule;
    render(<PiecePreview project={project} theme={theme} piece={piece} />);
    expect(await screen.findByRole("img", { name: "Test piece, page 1 of 2: Front" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("img", { name: "Test piece, page 2 of 2: Back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page 2, Back" })).toHaveAttribute("aria-current", "page");
  });

  it("bare: draws only the first page, each in its own shadow root, with no toolbar", async () => {
    const page = (label: string) => ({ w: 210, h: 297, label, svg: `<text>${label}</text>` });
    const piece = { ...base, render: () => ({ pages: [page("Front"), page("Back")] }) } as unknown as PieceModule;
    render(<PiecePreview project={project} theme={theme} piece={piece} bare />);
    const img = await screen.findByRole("img", { name: "Test piece, page 1 of 2" });
    expect(img.firstElementChild!.shadowRoot!.querySelector("svg")).toHaveTextContent("Front");
    expect(img.firstElementChild!.shadowRoot!.querySelector("svg")).toHaveAttribute("width", "100%");
    expect(screen.getByText("First of 2 pages")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Zoom" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next page" })).not.toBeInTheDocument();
  });
});
