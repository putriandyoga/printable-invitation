import { render, screen } from "@testing-library/react";
import SideMenu from "./SideMenu";

test("shows the four studio links", () => {
  render(<SideMenu pathname="/themes" />);
  const links = screen.getAllByRole("link");
  expect(links.map((l) => l.textContent)).toEqual(["Couples", "Themes", "Guide", "Settings"]);
  expect(links.map((l) => l.getAttribute("href"))).toEqual(["/couples", "/themes", "/guide", "/settings"]);
});

test("marks only the current page", () => {
  render(<SideMenu pathname="/themes" />);
  expect(screen.getByRole("link", { name: "Themes" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Couples" })).not.toHaveAttribute("aria-current");
});

test("keeps the parent active on a sub page", () => {
  render(<SideMenu pathname="/couples/abc/pieces" />);
  expect(screen.getByRole("link", { name: "Couples" })).toHaveAttribute("aria-current", "page");
});
