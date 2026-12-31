import { act, render, screen } from "@testing-library/react";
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

  it("opens and closes: Escape and a click outside close it", async () => {
    render(<><DataMenu /><p>elsewhere</p></>);
    const button = screen.getByRole("button", { name: /download/i });
    expect(button).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(button);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(button).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await userEvent.click(button);
    await userEvent.click(screen.getByText("elsewhere"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("shows the progress while the zip arrives, then saves it as a .zip", async () => {
    flush.mockResolvedValue(true);
    let done!: (b: Blob) => void;
    let report!: (f: number) => void;
    downloadData.mockImplementation((_id, _photos, onProgress) => { report = onProgress; return new Promise((r) => { done = r; }); });
    render(<DataMenu />);
    await userEvent.click(screen.getByRole("button", { name: /download/i }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Download data and photos" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Preparing data and photos…");
    expect(screen.getByRole("button", { name: /download/i })).toBeDisabled();
    await act(async () => { report(0.4); });
    expect(screen.getByRole("progressbar", { name: "Download progress" })).toHaveAttribute("value", "40");
    await act(async () => { done(new Blob(["zip"])); });
    expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), "x.zip");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("says why when the download fails", async () => {
    flush.mockResolvedValue(true);
    downloadData.mockRejectedValue(new Error("Can't reach the studio. Is it running?"));
    render(<DataMenu />);
    await userEvent.click(screen.getByRole("button", { name: /download/i }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Download data" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the studio. Is it running?");
    expect(screen.getByRole("button", { name: /download/i })).toBeEnabled();
  });
});
