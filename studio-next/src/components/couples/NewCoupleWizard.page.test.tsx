import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

let query = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));
const theme = (id: string, name: string) => ({ id, name, description: "", preview: `/${id}.png`, fontsHref: "", pieces: [], stocks: [] });
vi.mock("@/services/api/themes", () => ({
  themesService: { list: async () => [theme("sunflower", "Sunflower Romance"), theme("kawung", "Kawung Heritage")] },
}));

import NewCouplePage from "@/app/(studio)/couples/new/page";

const view = () => render(<QueryClientProvider client={new QueryClient()}><NewCouplePage /></QueryClientProvider>);

describe("New couple page with ?theme=", () => {
  it("preselects that theme in step 1", async () => {
    query = "theme=kawung";
    view();
    expect(await screen.findByRole("radio", { name: "Kawung Heritage" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: /next/i })).toBeEnabled();
  });

  it("ignores a theme that is not installed", async () => {
    query = "theme=nope";
    view();
    await screen.findByRole("radio", { name: "Kawung Heritage" });
    await waitFor(() => expect(screen.getByRole("button", { name: /next/i })).toBeDisabled());
  });
});
