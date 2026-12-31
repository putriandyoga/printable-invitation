import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ScrollPanel from "./ScrollPanel";

// jsdom has no layout: give the panel sizes by hand
function sized(el: HTMLElement, scrollHeight: number, clientHeight: number) {
  Object.defineProperty(el, "scrollHeight", { configurable: true, value: scrollHeight });
  Object.defineProperty(el, "clientHeight", { configurable: true, value: clientHeight });
}

describe("ScrollPanel", () => {
  it("says there is more below until scrolled to the end, and scrolls on click", async () => {
    const proto = HTMLElement.prototype as unknown as { scrollBy: unknown };
    const scrollBy = vi.fn();
    proto.scrollBy = scrollBy;
    const { container } = render(<ScrollPanel className="p"><ul><li>a</li></ul></ScrollPanel>);
    const panel = container.querySelector("aside")!;
    sized(panel, 1000, 400);
    fireEvent.scroll(panel);
    await userEvent.click(await screen.findByRole("button", { name: "More below" }));
    expect(scrollBy).toHaveBeenCalled();
    panel.scrollTop = 600;
    fireEvent.scroll(panel);
    expect(screen.queryByRole("button", { name: "More below" })).not.toBeInTheDocument();
  });

  it("shows nothing when everything fits", () => {
    const { container } = render(<ScrollPanel className="p"><p>a</p></ScrollPanel>);
    const panel = container.querySelector("aside")!;
    sized(panel, 400, 400);
    fireEvent.scroll(panel);
    expect(screen.queryByRole("button", { name: "More below" })).not.toBeInTheDocument();
  });
});
