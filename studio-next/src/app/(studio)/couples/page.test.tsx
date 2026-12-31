import type { ReactNode } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: ReactNode }) => <a href={href} {...r}>{children}</a> }));
const list = vi.fn();
const archive = vi.fn();
const restore = vi.fn();
vi.mock("@/services/api/projects", () => ({
  projectsService: { list: (...a: unknown[]) => list(...a), archive: (...a: unknown[]) => archive(...a), restore: (...a: unknown[]) => restore(...a), duplicate: vi.fn(), photoUrl: (id: string, f: string) => `/p/${id}/${f}` },
}));
vi.mock("@/services/api/themes", () => ({
  themesService: { list: async () => [{ id: "sunflower", name: "Sunflower Romance", description: "", preview: "/p.png", fontsHref: "/f.css", displayFont: "'Dancing Script'", pieces: [], stocks: [] }] },
}));

import CouplesPage from "./page";

const mk = (id: string, bride: string, groom: string) => ({ id, themeId: "sunflower", bride, groom, date: "2027-03-14", updatedAt: new Date(Date.now() - 2 * 86400e3).toISOString(), archived: false });
const view = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CouplesPage /></QueryClientProvider>);

beforeEach(() => { push.mockReset(); list.mockReset(); archive.mockReset(); restore.mockReset(); });

describe("Couples page", () => {
  it("lists couples and filters by search", async () => {
    list.mockResolvedValue([mk("a", "Nadia", "Yoga"), mk("b", "Sari", "Budi")]);
    view();
    expect(await screen.findByText("Nadia & Yoga")).toBeInTheDocument();
    expect(screen.getByText("Sari & Budi")).toBeInTheDocument();
    expect(screen.getAllByText(/2 days ago/).length).toBe(2);
    expect(screen.getAllByText(/14 Mar 2027/).length).toBe(2);
    await userEvent.type(screen.getByLabelText("Search couples"), "yoga");
    expect(screen.queryByText("Sari & Budi")).not.toBeInTheDocument();
    expect(screen.getByText("Nadia & Yoga")).toBeInTheDocument();
  });

  it("shows the full names when hovering a card, since long names are cut off", async () => {
    list.mockResolvedValue([mk("a", "Nadia Putri Kusumawardhani", "Muhammad Yoga Pratama")]);
    view();
    expect(await screen.findByRole("heading", { name: "Nadia Putri Kusumawardhani & Muhammad Yoga Pratama" })).toHaveAttribute("title", "Nadia Putri Kusumawardhani & Muhammad Yoga Pratama");
  });

  it("does not show the old list while the archived list loads", async () => {
    list.mockResolvedValueOnce([mk("a", "Nadia", "Yoga")]);
    view();
    await screen.findByText("Nadia & Yoga");
    list.mockImplementationOnce(() => new Promise(() => {}));
    await userEvent.click(screen.getByRole("checkbox", { name: "Show archived" }));
    expect(screen.queryByText("Nadia & Yoga")).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Loading couples" })).toBeInTheDocument();
  });

  it("marks a duplicate that wasn't renamed yet as (copy)", async () => {
    list.mockResolvedValue([{ ...mk("a-2", "Nadia", "Yoga"), copy: true }, mk("a", "Nadia", "Yoga")]);
    view();
    expect(await screen.findByRole("link", { name: "Open Nadia & Yoga (copy)" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Nadia & Yoga" })).toBeInTheDocument();
    expect(screen.getAllByText("(copy)")).toHaveLength(1);
  });

  it("the archive question closes with Escape and confirms with Enter", async () => {
    list.mockResolvedValue([mk("a", "Nadia", "Yoga")]);
    archive.mockResolvedValue({});
    view();
    await screen.findByText("Nadia & Yoga");
    await userEvent.click(screen.getByRole("button", { name: /actions for/i }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(screen.getByRole("dialog", { name: "Archive Nadia & Yoga" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /actions for/i }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Archive" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(archive).toHaveBeenCalledWith("a"));
  });

  it("shows the empty state with a New couple button", async () => {
    list.mockResolvedValue([]);
    view();
    expect(await screen.findByText("No couples yet")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "New couple" }));
    expect(push).toHaveBeenCalledWith("/couples/new");
  });

  it("shows an error with Try again", async () => {
    list.mockRejectedValueOnce(new Error("boom")).mockResolvedValue([mk("a", "Nadia", "Yoga")]);
    view();
    await userEvent.click(await screen.findByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Nadia & Yoga")).toBeInTheDocument();
  });

  it("archives after a confirm dialog", async () => {
    list.mockResolvedValue([mk("a", "Nadia", "Yoga")]);
    archive.mockResolvedValue({});
    view();
    await screen.findByText("Nadia & Yoga");
    await userEvent.click(screen.getByRole("button", { name: /actions for/i }));
    await userEvent.click(screen.getByRole("menuitem", { name: /archive/i }));
    expect(archive).not.toHaveBeenCalled();
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(archive).toHaveBeenCalledWith("a"));
  });

  it("hides archived couples until Show archived is on, then Restore brings one back", async () => {
    let archived = false;
    list.mockImplementation(async (o: { archived?: boolean }) =>
      [{ ...mk("a", "Nadia", "Yoga"), archived }, mk("b", "Sari", "Budi")].filter((c) => !c.archived || o?.archived));
    archive.mockImplementation(async () => { archived = true; return {}; });
    restore.mockImplementation(async () => { archived = false; return {}; });
    view();
    await screen.findByText("Nadia & Yoga");
    await userEvent.click(screen.getByRole("button", { name: "Actions for Nadia & Yoga" }));
    await userEvent.click(screen.getByRole("menuitem", { name: /archive/i }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(screen.queryByText("Nadia & Yoga")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("checkbox", { name: "Show archived" }));
    expect(await screen.findByText("Nadia & Yoga")).toBeInTheDocument();
    expect(screen.getByText("Archived")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Actions for Nadia & Yoga" }));
    expect(screen.queryByRole("menuitem", { name: /^archive/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: /restore/i }));
    await waitFor(() => expect(restore).toHaveBeenCalledWith("a"));
    await waitFor(() => expect(screen.queryByText("Archived")).not.toBeInTheDocument());
    expect(screen.getByText("Nadia & Yoga")).toBeInTheDocument();
  });
});
