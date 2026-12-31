import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("@/services/api/exports", () => ({ settingsService: { get: () => get() } }));

import SettingsPage from "./page";

const view = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SettingsPage /></QueryClientProvider>);

beforeEach(() => get.mockReset());

describe("Settings", () => {
  it("shows the data folder, Ghostscript and the version", async () => {
    get.mockResolvedValue({ dataDir: "D:\\studio-data", ghostscript: { found: true, path: "C:\\Program Files\\gs\\gs10.04.0\\bin\\gswin64c.exe" }, version: "0.1.0", platform: "win32", canOpenFolder: true });
    view();
    expect(await screen.findByLabelText("Data folder path")).toHaveTextContent("D:\\studio-data");
    expect(screen.getByText(/Installed\. The Export tab can make CMYK copies/)).toBeInTheDocument();
    expect(screen.getByLabelText("Ghostscript path")).toHaveTextContent("gswin64c.exe");
    expect(screen.getByText("0.1.0")).toBeInTheDocument();
    expect(screen.getByText("Works here: on the Export tab, it shows a PDF in its folder.")).toBeInTheDocument();
  });

  it("says how to get Ghostscript when it isn't found", async () => {
    get.mockResolvedValue({ dataDir: "/data", ghostscript: { found: false, path: null }, version: "0.1.0", platform: "linux", canOpenFolder: false });
    view();
    expect(await screen.findByText(/Not found\. PDFs still export in RGB/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ghostscript.com" })).toHaveAttribute("href", "https://ghostscript.com/releases/gsdnld.html");
    expect(screen.getByText("Not here: the studio runs on another computer. Download the PDFs instead.")).toBeInTheDocument();
  });

  it("shows an error with Try again", async () => {
    get.mockRejectedValueOnce(new Error("Can't reach the studio. Is it running?")).mockResolvedValue({ dataDir: "/data", ghostscript: { found: true, path: "/usr/bin/gs" }, version: "0.1.0", platform: "linux", canOpenFolder: true });
    view();
    expect(await screen.findByText("Can't reach the studio. Is it running?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Data folder path")).toHaveTextContent("/data");
  });
});
