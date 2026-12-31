import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn();
vi.mock("@/services/api/projects", () => ({
  projectsService: {
    update: (...a: unknown[]) => update(...a),
    get: vi.fn(),
    uploadPhoto: vi.fn(),
    photoUrl: (id: string, f: string) => `/api/projects/${id}/photos/${f}`,
  },
}));

import { queryKeys } from "@/hooks/queryKeys";
import { CoupleProvider } from "./CoupleProvider";
import PhotoGrid from "./PhotoGrid";

let qc: QueryClient;
const view = () => render(<QueryClientProvider client={qc}><CoupleProvider id="x"><PhotoGrid /></CoupleProvider></QueryClientProvider>);
const seed = (photos: string[], photoMeta: Record<string, unknown> = {}) =>
  qc.setQueryData(queryKeys.project("x"), { id: "x", updatedAt: "t1", photos, photoMeta });
const names = () => screen.getAllByRole("listitem").map((li) => within(li).getByTitle(/\.jpg$/).textContent);

beforeEach(() => {
  update.mockReset().mockImplementation(async (p) => ({ ...p, updatedAt: "t2" }));
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe("PhotoGrid", () => {
  it("shows the photos with their role, defaulting to pre-wedding", () => {
    seed(["a.jpg", "b.jpg"], { "b.jpg": { role: "other" } });
    view();
    expect(within(screen.getByRole("group", { name: "Role of a.jpg" })).getByRole("button", { name: "Pre-wedding" })).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByRole("group", { name: "Role of b.jpg" })).getByRole("button", { name: "Other" })).toHaveAttribute("aria-pressed", "true");
  });

  it("saves photoMeta when the role changes to other", async () => {
    seed(["a.jpg"], { "a.jpg": { role: "prewedding" } });
    view();
    await userEvent.click(within(screen.getByRole("group", { name: "Role of a.jpg" })).getByRole("button", { name: "Other" }));
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(update.mock.calls[0][0].photoMeta).toEqual({ "a.jpg": { role: "other" } });
  });

  it("asks before removing, then removes through the save", async () => {
    seed(["a.jpg", "b.jpg"], { "b.jpg": { role: "other" } });
    view();
    const card = screen.getAllByRole("listitem")[1];
    await userEvent.click(within(card).getByRole("button", { name: "Remove" }));
    expect(update).not.toHaveBeenCalled();
    expect(screen.getByText("b.jpg")).toBeInTheDocument();
    await userEvent.click(within(card).getByRole("button", { name: "Yes, remove" }));
    expect(screen.queryByText("b.jpg")).not.toBeInTheDocument();
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(update.mock.calls[0][0].photos).toEqual(["a.jpg"]);
    expect(update.mock.calls[0][0].photoMeta).toEqual({});
    expect(update.mock.calls[0][1]).toMatchObject({ removedPhotos: ["b.jpg"] });
  });

  it("keeps the photo when the removal is declined", async () => {
    seed(["a.jpg"]);
    view();
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep" }));
    expect(screen.getByText("a.jpg")).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it("reorders with the arrow buttons", async () => {
    seed(["a.jpg", "b.jpg", "c.jpg"]);
    view();
    expect(names()).toEqual(["a.jpg", "b.jpg", "c.jpg"]);
    await userEvent.click(screen.getByRole("button", { name: "Move c.jpg earlier" }));
    expect(names()).toEqual(["a.jpg", "c.jpg", "b.jpg"]);
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(update.mock.calls[0][0].photos).toEqual(["a.jpg", "c.jpg", "b.jpg"]);
    expect(screen.getByRole("button", { name: "Move a.jpg earlier" })).toBeDisabled();
  });

  it("shows an empty state with an upload area when there are no photos", () => {
    seed([]);
    view();
    expect(screen.getByText("No photos yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add photos" })).toBeInTheDocument();
  });

  it("drags a photo onto another's place to reorder, and saves the new order", async () => {
    seed(["a.jpg", "b.jpg", "c.jpg"]);
    view();
    const items = screen.getAllByRole("listitem");
    fireEvent.dragStart(items[2]);
    expect(items[2].className).toContain("opacity-50");
    fireEvent.dragOver(items[0]);
    fireEvent.drop(items[0]);
    fireEvent.dragEnd(items[2]);
    expect(names()).toEqual(["c.jpg", "a.jpg", "b.jpg"]);
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(update.mock.calls.at(-1)![0].photos).toEqual(["c.jpg", "a.jpg", "b.jpg"]);
  });

  it("a drop with nothing dragged changes nothing", () => {
    seed(["a.jpg", "b.jpg"]);
    view();
    fireEvent.drop(screen.getAllByRole("listitem")[0]);
    expect(names()).toEqual(["a.jpg", "b.jpg"]);
  });
});
