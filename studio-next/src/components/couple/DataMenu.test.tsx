import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const flush = vi.fn();
const downloadData = vi.fn();
const saveBlob = vi.fn();
vi.mock("@/components/couple/CoupleProvider", () => ({ useCouple: () => ({ id: "x", flush }) }));
vi.mock("@/services/api/projects", () => ({ projectsService: { downloadData: (...a: unknown[]) => downloadData(...a) } }));
vi.mock("@/utils/download", () => ({ saveBlob: (...a: unknown[]) => saveBlob(...a) }));

import DataMenu from "./DataMenu";

beforeEach(() => {
  flush.mockReset();
  downloadData.mockReset().mockResolvedValue(new Blob(["{}"]));
  saveBlob.mockReset();
});

describe("DataMenu", () => {
  it("downloads once the latest edits are saved", async () => {
    flush.mockResolvedValue(true);
    render(<DataMenu />);
    await userEvent.click(screen.getByRole("button", { name: /download/i }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Download data" }));
    expect(downloadData).toHaveBeenCalledWith("x", false, expect.any(Function));
    expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), "x.json");
  });

  it("stops and says so when the latest edits could not be saved", async () => {
    flush.mockResolvedValue(false);
    render(<DataMenu />);
    await userEvent.click(screen.getByRole("button", { name: /download/i }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Download data and photos" }));
    expect(downloadData).not.toHaveBeenCalled();
    expect(saveBlob).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Not downloaded: the latest changes aren't saved.");
  });
});
