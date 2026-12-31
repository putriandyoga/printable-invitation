import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { useCoupleTab } from "@/stores/coupleTab";
import CheckList, { fixTab } from "./CheckList";

beforeEach(() => useCoupleTab.setState({ pieceId: null }));

describe("CheckList", () => {
  it("knows where each kind of warning is fixed", () => {
    expect(fixTab("The brochure's programme still shows the sample: change it in the Texts tab")).toBe("texts");
    expect(fixTab("The poster has no questions: add 4 to 8 lines to its questions text")).toBe("texts");
    expect(fixTab("No pre-wedding photos yet: the prints show placeholders. Add photos in the Photos tab.")).toBe("photos");
    expect(fixTab("No event date yet: the invitation prints without a date")).toBe("details");
    expect(fixTab("No reply-by date yet: the details card and RSVP print without one")).toBe("details");
    expect(fixTab("None of the chosen photos are left: the prints show placeholders. Choose again in Pieces.")).toBe("pieces");
  });

  it("links each piece to where its warnings are fixed, with that piece open", async () => {
    render(
      <CheckList
        groups={[
          { pieceId: "brochure", name: "Brochure", warnings: ["No event date yet: the brochure prints without a date", "The brochure's programme still shows the sample: change it in the Texts tab"] },
          { pieceId: "menu", name: "Menu cards", warnings: [], error: "timeout" },
          { pieceId: "invitation", name: "Invitation", warnings: [] },
        ]}
      />,
    );
    const brochure = screen.getByRole("listitem", { name: "Brochure" });
    expect(within(brochure).getAllByRole("link").map((l) => [l.textContent?.trim(), l.getAttribute("href")])).toEqual([
      ["Add it in Details", "?tab=details"],
      ["Edit its wording", "?tab=texts"],
    ]);
    const menu = screen.getByRole("listitem", { name: "Menu cards" });
    const open = within(menu).getByRole("link", { name: "Open in Pieces: Menu cards" });
    expect(open).toHaveAttribute("href", "?tab=pieces");
    await userEvent.click(within(brochure).getByRole("link", { name: "Edit its wording: Brochure" }));
    expect(useCoupleTab.getState().pieceId).toBe("brochure");
    expect(screen.queryByRole("listitem", { name: "Invitation" })).not.toBeInTheDocument();
  });
});
