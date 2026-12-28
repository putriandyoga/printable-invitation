import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { getTheme } from "@/themes/registry";
import type { PieceModule, Project } from "@/themes/types";
import PiecePreview from "./PiecePreview";

// jsdom never loads stylesheets: no font link, so nothing waits for one.
const theme = { ...getTheme("sunflower")!, fontsHref: "" };
const project: Project = { id: "x", themeId: "sunflower", lang: "en", events: [], photos: [], pieces: {}, texts: {} };
const base = { id: "p", name: "Test piece", kind: "extra", supports: {}, papers: [{ id: "a4", w: 210, h: 297 }], bleed: false, stocks: [], options: [], textKeys: [] } as const;

describe("PiecePreview", () => {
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
});
