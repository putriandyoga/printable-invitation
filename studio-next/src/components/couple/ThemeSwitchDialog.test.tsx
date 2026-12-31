import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import ThemeSwitchDialog from "./ThemeSwitchDialog";

const piece = (id: string, name: string, kind: string, options: unknown[] = []) => ({ id, name, kind, papers: [{ id: "a5" }], options, supports: {}, bleed: false, stocks: [], textKeys: [] });
const from = { id: "sunflower", name: "Sunflower", description: "", preview: "/a.png", fontsHref: "", stocks: [], pieces: [piece("inv", "Flat invitation", "invitation"), piece("props", "Props", "extra")] };
const to = { id: "kawung", name: "Kawung", description: "Batik lines", preview: "/b.png", fontsHref: "", stocks: [], pieces: [piece("k-inv", "Kawung invitation", "invitation")] };
const project = { themeId: "sunflower", pieces: { inv: { inOrder: true, options: {} }, props: { inOrder: true, options: {} } } };

describe("ThemeSwitchDialog", () => {
  test("lists what changes before applying, and applies the switched project", async () => {
    const onApply = vi.fn();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render(<ThemeSwitchDialog project={project as any} current={from as any} themes={[from, to] as any} onApply={onApply} onClose={() => {}} />);
    const summary = screen.getByRole("region", { name: "What will change" });
    expect(within(summary).getByText(/Pieces kept \(1\)/)).toBeInTheDocument();
    expect(within(summary).getByText(/Kawung invitation/)).toBeInTheDocument();
    expect(within(summary).getByText(/Pieces dropped \(1\)/)).toBeInTheDocument();
    expect(within(summary).getByText("Props")).toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Change theme" }));
    expect(onApply).toHaveBeenCalledWith(expect.objectContaining({ themeId: "kawung", themeHistory: ["sunflower"] }));
  });

  test("says that dropped pieces and reset options are not kept for a switch back", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render(<ThemeSwitchDialog project={project as any} current={from as any} themes={[from, to] as any} onApply={() => {}} onClose={() => {}} />);
    const summary = screen.getByRole("region", { name: "What will change" });
    expect(within(summary).queryByText(/You can switch back later/)).not.toBeInTheDocument();
    expect(within(summary).getByText(/Dropped pieces and reset options are not kept/)).toBeInTheDocument();
  });

  test("with no other theme it says so", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render(<ThemeSwitchDialog project={project as any} current={from as any} themes={[from] as any} onApply={() => {}} onClose={() => {}} />);
    expect(screen.getByText(/no other theme/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change theme" })).toBeDisabled();
  });

  test("keeps Tab inside the window and closes on Escape wherever the focus is", async () => {
    const onClose = vi.fn();
    render(
      <>
        <button type="button">Behind</button>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <ThemeSwitchDialog project={project as any} current={from as any} themes={[from, to] as any} onApply={() => {}} onClose={onClose} />
      </>,
    );
    const dialog = screen.getByRole("dialog");
    const apply = within(dialog).getByRole("button", { name: "Change theme" });
    apply.focus();
    await userEvent.tab();
    // round to the first button, the Close (x) at the top
    expect(within(dialog).getAllByRole("button", { name: "Close" })[0]).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(apply).toHaveFocus();
    screen.getByRole("button", { name: "Behind" }).focus();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  test("shows each theme's description on its own card", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render(<ThemeSwitchDialog project={project as any} current={from as any} themes={[from, to] as any} onApply={() => {}} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Kawung" })).toHaveAccessibleDescription("Batik lines");
    // the chosen theme's shows whole
    expect(screen.getByText("Batik lines")).not.toHaveClass("line-clamp-2");
  });

  test("gives the focus back to the button that opened it", async () => {
    function Opener() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Open it</button>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {open && <ThemeSwitchDialog project={project as any} current={from as any} themes={[from, to] as any} onApply={() => {}} onClose={() => setOpen(false)} />}
        </>
      );
    }
    render(<Opener />);
    await userEvent.click(screen.getByRole("button", { name: "Open it" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Open it" })).toHaveFocus();
  });
});
