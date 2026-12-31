import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
});
