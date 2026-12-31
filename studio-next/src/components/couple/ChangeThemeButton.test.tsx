import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const couple = { id: "x", status: "idle", save: vi.fn(), flush: vi.fn() };
vi.mock("@/components/couple/CoupleProvider", () => ({ useCouple: () => couple }));
vi.mock("@/hooks/useProject", () => ({ useProject: () => ({ data: { id: "x", themeId: "sunflower" } }) }));
vi.mock("@/hooks/useThemes", () => ({ useThemes: () => ({ data: [{ id: "sunflower", name: "Sunflower", pieces: [] }] }) }));

import ChangeThemeButton from "./ChangeThemeButton";

beforeEach(() => { couple.status = "idle"; });

describe("ChangeThemeButton", () => {
  it("is usable normally", () => {
    render(<ChangeThemeButton />);
    expect(screen.getByRole("button", { name: "Change theme" })).toBeEnabled();
  });

  it("is disabled while the couple has a conflict, since nothing could be saved", () => {
    couple.status = "conflict";
    render(<ChangeThemeButton />);
    const button = screen.getByRole("button", { name: "Change theme" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "Reload the couple first");
  });
});
