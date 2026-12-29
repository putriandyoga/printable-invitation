import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DateField } from "./DateField";

function Field({ start, onChange }: { start: string; onChange: (v: string) => void }) {
  const [value, setValue] = useState(start);
  return <DateField id="d" label="Date" value={value} onChange={(v) => { setValue(v); onChange(v); }} className="" inputProps={{}} hasError={false} />;
}

describe("DateField", () => {
  it("keeps the last full date while a new one is half typed", async () => {
    const onChange = vi.fn();
    render(<Field start="2027-03-14" onChange={onChange} />);
    const box = screen.getByRole("textbox");
    // type over the whole date
    await userEvent.type(box, "2104", { initialSelectionStart: 0, initialSelectionEnd: 10 });
    expect(box).toHaveValue("21/04/");
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.type(box, "2028");
    expect(onChange).toHaveBeenLastCalledWith("2028-04-21");
  });

  it("saves an empty date only when the box is cleared", async () => {
    const onChange = vi.fn();
    render(<Field start="2027-03-14" onChange={onChange} />);
    const box = screen.getByRole("textbox");
    await userEvent.type(box, "{Backspace}");
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.clear(box);
    expect(onChange).toHaveBeenLastCalledWith("");
  });
});
