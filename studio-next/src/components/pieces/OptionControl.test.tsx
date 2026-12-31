import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OptionControl from "./OptionControl";

describe("OptionControl choices", () => {
  it("names card stocks without the word \"card\", keeping the whole name as a tooltip", async () => {
    const opt = {
      key: "stock", label: "Card stock", type: "choice", default: "midnight",
      choices: [{ value: "midnight", label: "Midnight navy card" }, { value: "ivory", label: "Ivory card (gold and navy ink)" }],
    };
    const onChange = vi.fn();
    render(<OptionControl opt={opt} options={[opt]} own={{}} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Midnight navy" })).toHaveAttribute("aria-pressed", "true");
    const ivory = screen.getByRole("button", { name: "Ivory (gold and navy ink)" });
    expect(ivory).toHaveAttribute("title", "Ivory card (gold and navy ink)");
    await userEvent.click(ivory);
    expect(onChange).toHaveBeenCalledWith("stock", "ivory");
  });

  it("leaves other choices as they are", () => {
    const opt = { key: "layout", label: "Layout", type: "choice", default: "card", choices: [{ value: "card", label: "Place card" }] };
    render(<OptionControl opt={opt} options={[opt]} own={{}} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: "Place card" })).not.toHaveAttribute("title");
  });
});
