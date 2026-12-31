import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/services/api/projects", () => ({ projectsService: { photoUrl: vi.fn() } }));

import CoupleCard from "./CoupleCard";

const couple = { id: "putri-yoga", themeId: "sunflower", bride: "Putri", groom: "Yoga", date: "2027-01-17", updatedAt: new Date().toISOString(), archived: false };

const ask = async (onArchive = vi.fn()) => {
  render(<CoupleCard couple={couple as never} onDuplicate={() => {}} onArchive={onArchive} onRestore={() => {}} />);
  await userEvent.click(screen.getByRole("button", { name: "Actions for Putri & Yoga" }));
  await userEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
  return screen.getByRole("dialog", { name: "Archive Putri & Yoga" });
};

describe("CoupleCard's Archive question", () => {
  it("keeps Tab on its two buttons", async () => {
    const dialog = await ask();
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    const archive = within(dialog).getByRole("button", { name: "Archive" });
    expect(archive).toHaveFocus();
    await userEvent.tab();
    expect(cancel).toHaveFocus();
    await userEvent.tab();
    expect(archive).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(cancel).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(archive).toHaveFocus();
  });

  it("closes on Escape wherever the focus is, without archiving", async () => {
    const onArchive = vi.fn();
    await ask(onArchive);
    screen.getByRole("link", { name: "Open Putri & Yoga" }).focus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onArchive).not.toHaveBeenCalled();
    // the menu item that opened it is gone: the focus goes back to the card's Actions button
    expect(screen.getByRole("button", { name: "Actions for Putri & Yoga" })).toHaveFocus();
  });

  it("gives the focus back to the Actions button after Cancel", async () => {
    const dialog = await ask();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Actions for Putri & Yoga" })).toHaveFocus();
  });

  it("archives with Archive", async () => {
    const onArchive = vi.fn();
    const dialog = await ask(onArchive);
    await userEvent.click(within(dialog).getByRole("button", { name: "Archive" }));
    expect(onArchive).toHaveBeenCalledWith("putri-yoga");
  });
});
