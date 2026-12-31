import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { listThemes, publicTheme } from "@/themes/registry";

const list = vi.fn(async () => JSON.parse(JSON.stringify(listThemes().map(publicTheme))));
vi.mock("@/services/api/themes", () => ({ themesService: { list: () => list() } }));

import ThemeGallery from "./ThemeGallery";

const view = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ThemeGallery />
    </QueryClientProvider>,
  );
const cardOf = async (name: string) => screen.findByRole("article", { name });

describe("ThemeGallery", () => {
  it("shows all 10 themes, each with its picture, palette swatches and piece count", async () => {
    view();
    expect(await screen.findAllByRole("article")).toHaveLength(10);
    for (const t of listThemes()) {
      const card = await cardOf(t.name);
      const palette = t.tokens!.palette;
      for (const [role, color] of [["Paper", palette.paper], ["Ink", palette.ink], ["Accent", palette.accent], ["Second accent", palette.accent2]]) {
        expect(within(card).getByRole("img", { name: `${role} ${color}` })).toBeInTheDocument();
      }
      expect(within(card).getByText(`${t.pieces.length} pieces`)).toBeInTheDocument();
      expect(card.querySelector("img")).toHaveAttribute("src", `/themes/${t.id}/preview.png`);
      expect(within(card).getByText(t.description)).toBeInTheDocument();
    }
  });

  it("links a card to its theme page and to a new couple with that theme", async () => {
    view();
    const card = await cardOf("Kawung Heritage");
    expect(within(card).getByRole("link", { name: "Kawung Heritage" })).toHaveAttribute("href", "/themes/kawung");
    expect(within(card).getByRole("link", { name: "Use this theme" })).toHaveAttribute("href", "/couples/new?theme=kawung");
    // a screen reader hears which theme each "Use this theme" is for
    expect(within(card).getByRole("link", { name: "Use this theme" })).toHaveAccessibleDescription("Kawung Heritage");
  });

  it("notes only the themes that suggest Islamic wording", async () => {
    view();
    expect(within(await cardOf("Emerald Arabesque")).getByText("Suggests Islamic wording")).toBeInTheDocument();
    expect(within(await cardOf("Sunflower Romance")).queryByText("Suggests Islamic wording")).not.toBeInTheDocument();
  });

  it("shows an error with Try again, and an empty state", async () => {
    list.mockRejectedValueOnce(new Error("no"));
    const first = view();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    first.unmount();
    list.mockResolvedValueOnce([]);
    view();
    expect(await screen.findByText("No themes installed")).toBeInTheDocument();
  });

  it("shows a loading skeleton while the themes arrive", async () => {
    let answer!: (v: unknown) => void;
    list.mockImplementationOnce(() => new Promise((r) => { answer = r; }));
    view();
    const loading = screen.getByRole("status", { name: "Loading themes" });
    expect(loading.querySelectorAll(".skeleton")).toHaveLength(6);
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    answer(JSON.parse(JSON.stringify(listThemes().map(publicTheme))));
    expect(await screen.findAllByRole("article")).toHaveLength(10);
    expect(screen.queryByRole("status", { name: "Loading themes" })).not.toBeInTheDocument();
  });
});
