import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/api/projects", () => ({
  projectsService: { update: vi.fn(() => new Promise(() => {})), get: vi.fn(), uploadPhoto: vi.fn(), photoUrl: vi.fn() },
}));
// each thumbnail counts its renders
const drawn = new Map<string, number>();
vi.mock("@/components/preview/PieceThumb", () => ({
  default: ({ piece }: { piece: { id: string } }) => {
    drawn.set(piece.id, (drawn.get(piece.id) ?? 0) + 1);
    return null;
  },
}));

import { CoupleProvider } from "@/components/couple/CoupleProvider";
import { queryKeys } from "@/hooks/queryKeys";
import { getTheme } from "@/themes/registry";
import type { Project } from "@/themes/types";
import PieceList from "./PieceList";

const theme = getTheme("sunflower")!;
const base: Project = { id: "x", updatedAt: "t1", themeId: "sunflower", lang: "en", photos: [], photoMeta: {}, texts: {}, pieces: {} } as Project;
let qc: QueryClient;
const onSelect = () => {};
const ui = (project: Project) => (
  <QueryClientProvider client={qc}>
    <CoupleProvider id="x">
      <PieceList theme={theme} project={project} selected="invitation-flat" onSelect={onSelect} />
    </CoupleProvider>
  </QueryClientProvider>
);

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(queryKeys.project("x"), base);
  drawn.clear();
});

describe("PieceList", () => {
  it("shows a tick as soon as it is clicked, before the couple's copy changes", async () => {
    render(ui(base));
    const box = screen.getByRole("checkbox", { name: "In this order: Wish cards" });
    // the project passed in stays the same: only the row's own state shows the tick
    await userEvent.click(box);
    expect(box).toBeChecked();
    expect((qc.getQueryData(queryKeys.project("x")) as Project).pieces["wish-cards"].inOrder).toBe(true);
  });

  it("follows the couple's copy when it changes from elsewhere", () => {
    const { rerender } = render(ui({ ...base, pieces: { "wish-cards": { inOrder: true, options: {} } } }));
    expect(screen.getByRole("checkbox", { name: "In this order: Wish cards" })).toBeChecked();
    rerender(ui({ ...base, updatedAt: "t2", pieces: { "wish-cards": { inOrder: false, options: {} } } }));
    expect(screen.getByRole("checkbox", { name: "In this order: Wish cards" })).not.toBeChecked();
  });

  it("renders again only the rows whose piece changed", () => {
    const { rerender } = render(ui(base));
    const once = new Map(drawn);
    expect(once.size).toBe(theme.pieces.length);
    // a tick: only that row renders again (its thumbnail skips the redraw itself, see sameThumb)
    rerender(ui({ ...base, updatedAt: "t2", pieces: { "wish-cards": { inOrder: true, options: {} } } }));
    const changed = theme.pieces.filter((p) => drawn.get(p.id) !== once.get(p.id)).map((p) => p.id);
    expect(changed).toEqual(["wish-cards"]);
    // an option of another piece: only that one
    const twice = new Map(drawn);
    rerender(ui({ ...base, updatedAt: "t3", pieces: { "wish-cards": { inOrder: true, options: {} }, "guest-book": { inOrder: false, options: { gap: 8 } } } }));
    expect(theme.pieces.filter((p) => drawn.get(p.id) !== twice.get(p.id)).map((p) => p.id)).toEqual(["guest-book"]);
    // the couple's language changes every piece
    const thrice = new Map(drawn);
    act(() => rerender(ui({ ...base, lang: "id", updatedAt: "t4", pieces: { "wish-cards": { inOrder: true, options: {} }, "guest-book": { inOrder: false, options: { gap: 8 } } } })));
    expect(theme.pieces.every((p) => drawn.get(p.id) !== thrice.get(p.id))).toBe(true);
  });

  it("hides the kind badge when the name says it", () => {
    render(ui(base));
    expect(within(screen.getByRole("listitem", { name: "Guest book" })).queryByText("Guest book", { selector: ".badge" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("listitem", { name: "Keepsake set" })).getByText("Extra", { selector: ".badge" })).toBeInTheDocument();
  });
});
