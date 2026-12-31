import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

// an autosave that refuses every edit
const save = vi.fn(() => false);
vi.mock("@/components/couple/CoupleProvider", () => ({ useCouple: () => ({ save, status: "saved" }) }));
vi.mock("@/components/preview/PieceThumb", () => ({ default: () => null }));

import { getTheme } from "@/themes/registry";
import type { Project } from "@/themes/types";
import PieceList from "./PieceList";

const theme = getTheme("sunflower")!;
const project = { id: "x", updatedAt: "t1", themeId: "sunflower", lang: "en", photos: [], photoMeta: {}, texts: {}, pieces: {} } as Project;

describe("PieceList, when the autosave refuses a tick", () => {
  it("leaves the box unticked", async () => {
    render(<PieceList theme={theme} project={project} selected="invitation-flat" onSelect={() => {}} />);
    const box = screen.getByRole("checkbox", { name: "In this order: Wish cards" });
    await userEvent.click(box);
    expect(save).toHaveBeenCalled();
    expect(box).not.toBeChecked();
  });
});
