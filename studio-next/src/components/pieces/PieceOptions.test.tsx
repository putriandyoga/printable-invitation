import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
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
import { CoupleProvider } from "@/components/couple/CoupleProvider";
import { getTheme } from "@/themes/registry";
import type { PieceModule, Project } from "@/themes/types";
import PieceOptions from "./PieceOptions";
import PieceList from "./PieceList";

const theme = getTheme("sunflower")!;
const sunflower = (id: string) => theme.pieces.find((p) => p.id === id)!;

// A piece with one option of each type, as the old studio's pieces declare them.
const fixture: PieceModule = {
  id: "fixture",
  name: "Fixture",
  kind: "extra",
  supports: {},
  papers: [{ id: "a4", w: 210, h: 297 }, { id: "f4", w: 215, h: 330 }],
  bleed: true,
  stocks: [],
  textKeys: [],
  render: () => ({ pages: [] }),
  options: [
    { key: "cover", label: "Back cover", type: "choice", default: "minimalist", choices: [{ value: "minimalist", label: "Initials" }, { value: "quote", label: "Quote" }] },
    { key: "gap", label: "Gap", type: "choice", default: 4, choices: [2, 4, 8] },
    { key: "copies", label: "Copies", type: "number", default: 10, min: 1, max: 60 },
    { key: "quote", label: "Quote on the back", type: "text", default: "Sunshine" },
    { key: "cut", label: "Cut lines", type: "bool", default: true },
    { key: "photo1", label: "Photo frame 1", type: "choice", default: "", choicesFrom: "photos", choices: [{ value: "", label: "First photo" }, { value: "none", label: "Empty frame" }] },
    { key: "prints", label: "Photos to print", type: "photos", choicesFrom: "photos", default: [] },
    { key: "counts", label: "How many of each", type: "counts", default: { bride: 1, liner: 1 }, items: [
      { key: "bride", label: "Bride name card", group: "Table", default: 1 },
      { key: "liner", label: "Envelope liner", group: "Guests", default: 1, kind: "full" },
    ] },
  ],
};

let qc: QueryClient;
const seed = (over: Partial<Project> = {}) =>
  qc.setQueryData(queryKeys.project("x"), { id: "x", updatedAt: "t1", themeId: "sunflower", lang: "en", photos: [], photoMeta: {}, pieces: {}, texts: {}, ...over });

// Reads the project from the cache, as the Pieces tab does, so saved edits show at once.
function Options({ piece }: { piece: PieceModule }) {
  const { data } = useQuery<Project>({ queryKey: queryKeys.project("x"), enabled: false, queryFn: () => null as never });
  return data ? <PieceOptions piece={piece} project={data} theme={theme} /> : null;
}
function List() {
  const { data } = useQuery<Project>({ queryKey: queryKeys.project("x"), enabled: false, queryFn: () => null as never });
  return data ? <PieceList theme={theme} project={data} selected="invitation-flat" onSelect={() => {}} thumbnails={false} /> : null;
}
const view = (ui: React.ReactNode) => render(<QueryClientProvider client={qc}><CoupleProvider id="x">{ui}</CoupleProvider></QueryClientProvider>);
const saved = async () => {
  await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
  return update.mock.calls.at(-1)![0] as Project;
};
const group = (name: string) => screen.getByRole("group", { name });
const cleanupAndSeed = (over: Partial<Project>) => {
  cleanup();
  seed(over);
};
const pressed = (name: string) => within(group(name)).getAllByRole("button").filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent);

beforeEach(() => {
  update.mockReset().mockImplementation(async (p) => ({ ...p, updatedAt: "t2" }));
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe("PieceOptions", () => {
  it("shows labelled choice chips and saves a pick", async () => {
    seed();
    view(<Options piece={fixture} />);
    expect(pressed("Back cover")).toEqual(["Initials"]);
    expect(within(group("Gap")).getAllByRole("button").map((b) => b.textContent)).toEqual(["2", "4", "8"]);
    expect(pressed("Gap")).toEqual(["4"]);
    await userEvent.click(within(group("Back cover")).getByRole("button", { name: "Quote" }));
    expect(pressed("Back cover")).toEqual(["Quote"]);
    expect((await saved()).pieces.fixture.options.cover).toBe("quote");
  });

  it("keeps a plain number choice a number", async () => {
    seed();
    view(<Options piece={fixture} />);
    await userEvent.click(within(group("Gap")).getByRole("button", { name: "8" }));
    expect((await saved()).pieces.fixture.options.gap).toBe(8);
  });

  it("resolves defaultBy against the current style", async () => {
    const gb = sunflower("guest-book");
    seed({ pieces: { "guest-book": { inOrder: false, options: { style: "prompts" } } } });
    view(<Options piece={gb} />);
    expect(screen.getByLabelText("Inside pages")).toHaveValue(15);
    expect(screen.getByLabelText("Rows (card styles only)")).toHaveValue(2);
    await userEvent.click(within(group("Style")).getByRole("button", { name: "New" }));
    expect(screen.getByLabelText("Inside pages")).toHaveValue(10);
    expect(screen.getByLabelText("Rows (card styles only)")).toHaveValue(3);
  });

  it("saves a number and a text", async () => {
    seed();
    view(<Options piece={fixture} />);
    const copies = screen.getByLabelText("Copies");
    expect(copies).toHaveValue(10);
    await userEvent.clear(copies);
    await userEvent.type(copies, "24");
    const quote = screen.getByLabelText("Quote on the back");
    expect(quote).toHaveValue("Sunshine");
    await userEvent.clear(quote);
    await userEvent.type(quote, "Hello");
    const p = await saved();
    expect(p.pieces.fixture.options.copies).toBe(24);
    expect(p.pieces.fixture.options.quote).toBe("Hello");
  });

  it("toggles a yes/no option", async () => {
    seed();
    view(<Options piece={fixture} />);
    const cut = screen.getByRole("checkbox", { name: "Cut lines" });
    expect(cut).toBeChecked();
    await userEvent.click(cut);
    expect((await saved()).pieces.fixture.options.cut).toBe(false);
  });

  it("lists the couple's pre-wedding photos first in a photo choice", async () => {
    seed({ photos: ["b.jpg", "a.jpg", "c.jpg"], photoMeta: { "b.jpg": { role: "other" }, "a.jpg": { role: "prewedding" } } });
    view(<Options piece={fixture} />);
    const names = within(group("Photo frame 1")).getAllByRole("button").map((b) => b.getAttribute("aria-label") || b.textContent);
    expect(names).toEqual(["First photo", "Empty frame", "a.jpg (pre-wedding)", "c.jpg (pre-wedding)", "b.jpg"]);
    await userEvent.click(within(group("Photo frame 1")).getByRole("button", { name: "b.jpg" }));
    expect((await saved()).pieces.fixture.options.photo1).toBe("b.jpg");
  });

  it("picks several photos for a photos option, and none means every pre-wedding photo", async () => {
    seed({ photos: ["b.jpg", "a.jpg"], photoMeta: { "a.jpg": { role: "prewedding" }, "b.jpg": { role: "other" } } });
    view(<Options piece={fixture} />);
    expect(pressed("Photos to print")).toEqual(["All pre-wedding photos"]);
    await userEvent.click(within(group("Photos to print")).getByRole("button", { name: "b.jpg" }));
    expect((await saved()).pieces.fixture.options.prints).toEqual(["b.jpg"]);
    await userEvent.click(within(group("Photos to print")).getByRole("button", { name: "a.jpg (pre-wedding)" }));
    await waitFor(() => expect(update.mock.calls.at(-1)![0].pieces.fixture.options.prints).toEqual(["b.jpg", "a.jpg"]), { timeout: 3000 });
    await userEvent.click(within(group("Photos to print")).getByRole("button", { name: "All pre-wedding photos" }));
    await waitFor(() => expect(update.mock.calls.at(-1)![0].pieces.fixture.options.prints).toEqual([]), { timeout: 3000 });
  });

  it("a deleted photo still in the picks isn't counted, numbered or kept", async () => {
    seed({
      photos: ["a.jpg", "b.jpg"], photoMeta: {},
      pieces: { fixture: { inOrder: true, options: { prints: ["gone.jpg", "b.jpg", "a.jpg"] } } },
    });
    view(<Options piece={fixture} />);
    expect(screen.getByText("2 chosen, printed in the order shown by the numbers.")).toBeInTheDocument();
    const b = within(group("Photos to print")).getByRole("button", { name: "b.jpg (pre-wedding)" });
    expect(b).toHaveAttribute("aria-pressed", "true");
    expect(within(b).getByText("1")).toBeInTheDocument();
    await userEvent.click(within(group("Photos to print")).getByRole("button", { name: "a.jpg (pre-wedding)" }));
    expect((await saved()).pieces.fixture.options.prints).toEqual(["b.jpg"]);
  });

  it("when every picked photo was deleted, it shows \"All pre-wedding photos\", as it prints", () => {
    seed({ photos: ["a.jpg"], photoMeta: {}, pieces: { fixture: { inOrder: true, options: { prints: ["gone.jpg"] } } } });
    view(<Options piece={fixture} />);
    expect(pressed("Photos to print")).toEqual(["All pre-wedding photos"]);
    expect(screen.queryByText(/chosen, printed in the order/)).not.toBeInTheDocument();
  });

  it("edits counts with steppers and shows the total", async () => {
    seed();
    view(<Options piece={fixture} />);
    expect(screen.getByText("2 in all")).toBeInTheDocument();
    expect(screen.getByText("(whole sheet)")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "More: Bride name card" }));
    expect(screen.getByText("3 in all")).toBeInTheDocument();
    expect((await saved()).pieces.fixture.options.counts).toEqual({ bride: 2, liner: 1 });
  });

  it("shows paper chips, F4 by default, and saves the paper", async () => {
    seed();
    view(<Options piece={fixture} />);
    expect(pressed("Paper")).toEqual(["F4, 215 × 330 mm"]);
    await userEvent.click(within(group("Paper")).getByRole("button", { name: "A4, 210 × 297 mm" }));
    expect(pressed("Paper")).toEqual(["A4, 210 × 297 mm"]);
    expect((await saved()).pieces.fixture.paper).toBe("a4");
  });

  it("names each paper as the sheet really prints when the white margin turns it", () => {
    seed();
    view(<Options piece={sunflower("invitation-flat")} />);
    const names = () => within(group("Paper")).getAllByRole("button").map((b) => b.textContent);
    expect(names()).toEqual(["A4, 297 × 210 mm", "F4, 330 × 215 mm", "A5, 148 × 210 mm"]);
    cleanupAndSeed({ pieces: { "invitation-flat": { inOrder: true, options: { homeMargin: true } } } });
    view(<Options piece={sunflower("invitation-flat")} />);
    // A5 has no room for the margin, so it prints as it is
    expect(names()).toEqual(["A4 portrait, 210 × 297 mm", "F4 portrait, 215 × 330 mm", "A5, 148 × 210 mm"]);
  });

  it("hides the paper chips for a piece that sizes its own page, and notes its own bleed", () => {
    seed();
    view(<Options piece={sunflower("welcome-banner")} />);
    expect(screen.queryByRole("group", { name: "Paper" })).not.toBeInTheDocument();
    expect(screen.getByText("This banner has its own bleed")).toBeInTheDocument();
    expect(screen.getByLabelText("Width in cm")).toHaveValue(75);
  });

  it("saves inOrder when In this order is ticked", async () => {
    seed();
    view(<Options piece={fixture} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "In this order" }));
    const p = await saved();
    expect(p.pieces.fixture).toEqual({ inOrder: true, options: {} });
  });
});

describe("PieceList", () => {
  it("lists every piece with its kind and saves the In this order tick", async () => {
    seed({ pieces: { "wish-cards": { inOrder: true, options: { sheets: 3 } } } });
    view(<List />);
    expect(screen.getAllByRole("listitem")).toHaveLength(theme.pieces.length);
    const row = screen.getByRole("listitem", { name: "Invitation, flat cards" });
    // the kind badge shows only when the name doesn't say it already
    expect(within(row).queryByText("Invitation")).not.toBeInTheDocument();
    expect(within(screen.getByRole("listitem", { name: "Keepsake set" })).getByText("Extra")).toBeInTheDocument();
    expect(screen.getByText(`1 of ${theme.pieces.length} in this order`)).toBeInTheDocument();
    await userEvent.click(within(row).getByRole("checkbox", { name: "In this order: Invitation, flat cards" }));
    const p = await saved();
    expect(p.pieces["invitation-flat"].inOrder).toBe(true);
    expect(p.pieces["wish-cards"]).toEqual({ inOrder: true, options: { sheets: 3 } });
  });

  it("keeps a ticked piece of another theme listed", () => {
    seed({ pieces: { "gold-menu": { inOrder: true, options: {} } } });
    view(<List />);
    expect(screen.getByText("gold-menu")).toBeInTheDocument();
    expect(screen.getByText("Not in Sunflower Romance")).toBeInTheDocument();
  });
});
