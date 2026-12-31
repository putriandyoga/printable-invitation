import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn();
vi.mock("@/services/api/projects", () => ({
  projectsService: { update: (...a: unknown[]) => update(...a), get: vi.fn(), uploadPhoto: vi.fn(), photoUrl: vi.fn() },
}));
const run = vi.fn();
const files = vi.fn();
const reveal = vi.fn();
const settings = vi.fn();
vi.mock("@/services/api/exports", () => ({
  exportsService: {
    run: (...a: unknown[]) => run(...a),
    files: (...a: unknown[]) => files(...a),
    reveal: (...a: unknown[]) => reveal(...a),
    fileUrl: (id: string, name: string, o: { download?: boolean } = {}) => `/api/projects/${id}/files/${name}${o.download ? "?download=1" : ""}`,
  },
  settingsService: { get: () => settings() },
}));

import { CoupleProvider, useCouple } from "@/components/couple/CoupleProvider";
import { sampleProject } from "@/engine/fixtures.js";
import { queryKeys } from "@/hooks/queryKeys";
import ExportPanel from "./ExportPanel";

let qc: QueryClient;
// an edit made elsewhere on the couple page, still waiting for the autosave
function EditButton() {
  const { save } = useCouple();
  return <button type="button" onClick={() => save({ rsvpBy: "2027-01-01" })}>Make an edit</button>;
}
const view = () => render(<QueryClientProvider client={qc}><CoupleProvider id="x"><EditButton /><ExportPanel /></CoupleProvider></QueryClientProvider>);
const seed = (pieces: Record<string, unknown>) =>
  qc.setQueryData(queryKeys.project("x"), { ...sampleProject({ lang: "en" }), id: "x", updatedAt: "t1", photos: [], photoMeta: {}, texts: {}, pieces });
const TICKED = { "wish-cards": { inOrder: true, options: {} }, "voting-poster": { inOrder: true, paper: "a2", options: {} }, "date-night-cards": { inOrder: false, options: {} }, "date-night": { inOrder: false, options: {} } };
const gs = (found: boolean) => ({ dataDir: "/data", ghostscript: { found, path: found ? "/usr/bin/gs" : null }, version: "0.1.0", platform: "linux", canOpenFolder: true });
const order = () => screen.getByRole("region", { name: "Pieces in this order" });

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  update.mockReset();
  run.mockReset();
  reveal.mockReset();
  files.mockReset().mockResolvedValue([]);
  settings.mockReset().mockResolvedValue(gs(true));
});

describe("ExportPanel", () => {
  it("lists only the ticked pieces, with their paper", async () => {
    seed(TICKED);
    view();
    const items = within(order()).getAllByRole("listitem");
    expect(items.map((li) => li.getAttribute("aria-label"))).toEqual(["Wish cards", "Voting poster"]);
    expect(within(items[1]).getByText(/A2, 420 × 594 mm/)).toBeInTheDocument();
    // the kind shows only when the name doesn't already say it
    expect(within(items[0]).queryByText("Wish cards", { selector: ".badge" })).not.toBeInTheDocument();
    expect(within(items[1]).getByText("Extra", { selector: ".badge" })).toBeInTheDocument();
    expect(screen.queryByRole("listitem", { name: "Date night cards" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export all ticked (2)" })).toBeEnabled();
  });

  it("names a sheet the white margin turns as it really prints", async () => {
    seed({ "wish-cards": { inOrder: true, options: { homeMargin: true } } });
    view();
    const items = within(order()).getAllByRole("listitem");
    expect(within(items[0]).getByText(/A4 portrait, 210 × 297 mm/)).toBeInTheDocument();
  });

  it("\"Export all ticked\" posts them with the RGB/CMYK and bleed choices, then lists the files", async () => {
    seed(TICKED);
    run.mockResolvedValue({
      files: ["exports/wish-cards-a4-landscape-20270117-0800.pdf", "exports/wish-cards-a4-landscape-20270117-0800-cmyk.pdf", "exports/voting-poster-a2-20270117-0800-bleed.pdf"],
      warnings: [],
      results: [
        { pieceId: "wish-cards", name: "Wish cards", files: ["exports/wish-cards-a4-landscape-20270117-0800.pdf", "exports/wish-cards-a4-landscape-20270117-0800-cmyk.pdf"], warnings: [] },
        { pieceId: "voting-poster", name: "Voting poster", files: ["exports/voting-poster-a2-20270117-0800-bleed.pdf"], warnings: [] },
      ],
    });
    view();
    await waitFor(() => expect(screen.getByRole("checkbox", { name: /CMYK copy/ })).toBeEnabled());
    await userEvent.click(screen.getByRole("checkbox", { name: /Add 3 mm bleed/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: /CMYK copy/ }));
    expect(within(order()).getByText(/No bleed: printed several to a sheet/)).toBeInTheDocument();
    const filesBefore = files.mock.calls.length;
    await userEvent.click(screen.getByRole("button", { name: "Export all ticked (2)" }));
    await waitFor(() => expect(run).toHaveBeenCalledWith("x", { pieces: ["wish-cards", "voting-poster"], cmyk: true, bleed: true }));
    expect(await screen.findByText("3 PDFs saved. They are listed below.")).toBeInTheDocument();
    expect(within(screen.getByRole("listitem", { name: "Wish cards" })).getByText("Saved, with a CMYK copy. Both are listed under PDFs.")).toBeInTheDocument();
    const poster = screen.getByRole("listitem", { name: "Voting poster" });
    expect(within(poster).getByText("Saved. It is listed under PDFs.")).toBeInTheDocument();
    expect(within(poster).queryByText(/voting-poster-a2/)).not.toBeInTheDocument();
    // "Export", then "Exported"
    expect(within(poster).getByRole("button", { name: "Export Voting poster" })).toHaveTextContent("Exported");
    await waitFor(() => expect(files.mock.calls.length).toBeGreaterThan(filesBefore));
    // the file no longer matches once the bleed choice changes
    await userEvent.click(screen.getByRole("checkbox", { name: /Add 3 mm bleed/ }));
    expect(within(poster).getByRole("button", { name: "Export Voting poster" })).toHaveTextContent(/^Export$/);
    await userEvent.click(screen.getByRole("checkbox", { name: /Add 3 mm bleed/ }));
    expect(within(poster).getByRole("button", { name: "Export Voting poster" })).toHaveTextContent("Exported");
  });

  it("says why a piece has no bleed: several to a sheet, folded or bound", async () => {
    seed({ ...TICKED, "guest-book": { inOrder: true, options: {} }, "invitation-folded": { inOrder: true, options: {} } });
    view();
    await userEvent.click(screen.getByRole("checkbox", { name: /Add 3 mm bleed/ }));
    expect(within(screen.getByRole("listitem", { name: "Wish cards" })).getByText(/No bleed: printed several to a sheet/)).toBeInTheDocument();
    expect(within(screen.getByRole("listitem", { name: "Guest book" })).getByText(/No bleed: bound from whole pages, not cut/)).toBeInTheDocument();
    expect(within(screen.getByRole("listitem", { name: "Invitation, folded" })).getByText(/No bleed: folded from one sheet, not cut/)).toBeInTheDocument();
  });

  it("CMYK stays off while the studio checks for Ghostscript, and if that check fails", async () => {
    let answer: (v: unknown) => void = () => {};
    settings.mockReturnValueOnce(new Promise((r) => { answer = r; }));
    seed(TICKED);
    view();
    const box = screen.getByRole("checkbox", { name: /CMYK copy/ });
    expect(box).toBeDisabled();
    expect(box).toHaveAccessibleDescription(/Checking for Ghostscript/);
    answer(gs(true));
    await waitFor(() => expect(box).toBeEnabled());
  });

  it("CMYK is off with a way to check again when the settings can't be read", async () => {
    settings.mockRejectedValue(new Error("down"));
    seed(TICKED);
    view();
    expect(await screen.findByText(/couldn't check for Ghostscript/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /CMYK copy/ })).toBeDisabled();
    settings.mockResolvedValue(gs(true));
    await userEvent.click(screen.getByRole("button", { name: "Check again" }));
    await waitFor(() => expect(screen.getByRole("checkbox", { name: /CMYK copy/ })).toBeEnabled());
  });

  it("a missing PDF maker is said plainly, with the guide's fix", async () => {
    const { ApiError } = await import("@/services/api/apiError");
    seed(TICKED);
    run.mockRejectedValue(new ApiError("The PDF maker isn't installed yet. Run setup.bat again.", { status: 500, code: "browser_missing" }));
    view();
    await userEvent.click(screen.getByRole("button", { name: "Export all ticked (2)" }));
    expect(await screen.findByText("The PDF maker isn't installed")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "How to fix this" })).toHaveAttribute("href", "/guide/10-troubleshooting#the-pdf-maker-isnt-installed");
    expect(screen.queryByText(/Executable doesn't exist/)).not.toBeInTheDocument();
  });

  it("an edit still waiting is saved before the export, which records the saved updatedAt", async () => {
    seed(TICKED);
    update.mockImplementation(async (p: Record<string, unknown>) => ({ ...p, updatedAt: "t2" }));
    run.mockResolvedValue({ files: ["exports/v.pdf"], warnings: [], results: [{ pieceId: "voting-poster", name: "Voting poster", files: ["exports/v.pdf"], warnings: [] }] });
    view();
    await userEvent.click(screen.getByRole("button", { name: "Make an edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Export Voting poster" }));
    await waitFor(() => expect(run).toHaveBeenCalled());
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.invocationCallOrder[0]).toBeLessThan(run.mock.invocationCallOrder[0]);
    // made from the saved copy (t2), so it shows "Exported"
    expect(await within(screen.getByRole("listitem", { name: "Voting poster" })).findByRole("button", { name: "Export Voting poster" })).toHaveTextContent("Exported");
  });

  it("does not export when saving first hits a conflict (409)", async () => {
    const { ApiError } = await import("@/services/api/apiError");
    seed(TICKED);
    update.mockRejectedValue(new ApiError("Changed in another tab", { status: 409 }));
    view();
    await userEvent.click(screen.getByRole("button", { name: "Make an edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Export all ticked (2)" }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(await screen.findByText("Reload before exporting")).toBeInTheDocument();
    expect(run).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Export all ticked (2)" })).toBeDisabled();
  });

  it("does not export when saving first fails, and says why", async () => {
    const { ApiError } = await import("@/services/api/apiError");
    seed(TICKED);
    update.mockRejectedValue(new ApiError("The studio isn't answering", { status: 500 }));
    view();
    await userEvent.click(screen.getByRole("button", { name: "Make an edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Export Voting poster" }));
    expect(await screen.findByText("Not exported: the latest changes aren't saved")).toBeInTheDocument();
    expect(run).not.toHaveBeenCalled();
    expect(screen.queryByText("Export finished")).not.toBeInTheDocument();
  });

  it("one piece's Export button posts only that piece", async () => {
    seed(TICKED);
    run.mockResolvedValue({ files: ["exports/v.pdf"], warnings: [], results: [{ pieceId: "voting-poster", name: "Voting poster", files: ["exports/v.pdf"], warnings: [] }] });
    view();
    await userEvent.click(screen.getByRole("button", { name: "Export Voting poster" }));
    await waitFor(() => expect(run).toHaveBeenCalledWith("x", { pieces: ["voting-poster"], cmyk: false, bleed: false }));
    expect(await screen.findByText("1 PDF saved. It is listed below.")).toBeInTheDocument();
  });

  it("the CMYK checkbox is off with \"Install Ghostscript to export CMYK\" when Ghostscript isn't found", async () => {
    settings.mockResolvedValue(gs(false));
    seed(TICKED);
    view();
    expect(await screen.findByText(/Install Ghostscript to export CMYK/)).toBeInTheDocument();
    const box = screen.getByRole("checkbox", { name: /CMYK copy/ });
    expect(box).toBeDisabled();
    expect(box).toHaveAccessibleDescription(/Install Ghostscript to export CMYK/);
  });

  it("warnings group per piece: the pre-check, then what the export found, and a failed piece", async () => {
    seed(TICKED);
    run.mockResolvedValue({
      files: ["exports/w.pdf"],
      warnings: [],
      results: [
        { pieceId: "wish-cards", name: "Wish cards", files: ["exports/w.pdf"], warnings: ["The photo small.jpg prints at about 120 dpi in its slot, under 200 dpi, so it may look soft. Use a larger file."] },
        { pieceId: "voting-poster", name: "Voting poster", files: [], warnings: [], error: "The print view didn't finish loading: timeout" },
      ],
    });
    view();
    const check = screen.getByRole("region", { name: "Check before printing" });
    expect(within(check).getByText(/Nothing to check/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Export all ticked (2)" }));
    const wish = await within(check).findByRole("listitem", { name: "Wish cards" });
    expect(within(wish).getByText(/small\.jpg prints at about 120 dpi/)).toBeInTheDocument();
    const poster = within(check).getByRole("listitem", { name: "Voting poster" });
    expect(within(poster).getByText("The export failed: The print view didn't finish loading: timeout")).toBeInTheDocument();
    expect(within(poster).queryByText(/small\.jpg/)).not.toBeInTheDocument();
    expect(screen.getByText("1 piece failed")).toBeInTheDocument();
  });

  it("the pre-check shows a piece's own warnings before any export", () => {
    const p = sampleProject({ lang: "en" });
    qc.setQueryData(queryKeys.project("x"), {
      ...p, id: "x", updatedAt: "t1", photos: [], photoMeta: {}, texts: {},
      events: p.events.map((e: Record<string, unknown>) => ({ ...e, date: "" })),
      pieces: { "wish-cards": { inOrder: true, options: {} } },
    });
    view();
    const group = within(screen.getByRole("region", { name: "Check before printing" })).getByRole("listitem", { name: "Wish cards" });
    expect(within(group).getByText(/No event date yet/)).toBeInTheDocument();
    // a link to where it is fixed
    expect(within(group).getByRole("link", { name: "Add it in Details: Wish cards" })).toHaveAttribute("href", "?tab=details");
  });

  it("nothing ticked: says what to do and links to the Pieces tab", async () => {
    seed({ "wish-cards": { inOrder: false, options: {} } });
    view();
    expect(screen.getByText("No pieces in this order yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Pieces" })).toHaveAttribute("href", "?tab=pieces");
    expect(screen.queryByRole("button", { name: /Export all ticked/ })).not.toBeInTheDocument();
  });

  it("lists the PDFs with Open, Download and Open folder", async () => {
    seed(TICKED);
    files.mockResolvedValue([{ name: "voting-poster-a2-20270117-0800-bleed-cmyk.pdf", size: 2_400_000, modified: "2027-01-17T08:00:00.000Z", cmyk: true, bleed: true }]);
    reveal.mockResolvedValue({ ok: true });
    view();
    // named in plain words; the file name shows on hover and is read after them
    const row = await screen.findByRole("listitem", { name: /^Voting poster, A2, CMYK, bleed, \d\d:\d\d$/ });
    expect(within(row).getByText("Voting poster, A2")).toBeInTheDocument();
    expect(within(row).getByText(". File name: voting-poster-a2-20270117-0800-bleed-cmyk.pdf")).toHaveClass("sr-only");
    expect(within(row).getByTitle("voting-poster-a2-20270117-0800-bleed-cmyk.pdf")).toBeInTheDocument();
    // each button names the file it acts on, its visible word first
    expect(within(row).getByRole("link", { name: /^Open Voting poster, A2, CMYK, bleed, \d\d:\d\d$/ })).toHaveAttribute("href", "/api/projects/x/files/voting-poster-a2-20270117-0800-bleed-cmyk.pdf");
    expect(within(row).getByRole("link", { name: /^Download Voting poster, A2, CMYK, bleed, / })).toHaveAttribute("href", "/api/projects/x/files/voting-poster-a2-20270117-0800-bleed-cmyk.pdf?download=1");
    expect(within(row).getByText("2.3 MB")).toBeInTheDocument();
    expect(within(row).getByText("CMYK")).toBeInTheDocument();
    await userEvent.click(within(row).getByRole("button", { name: /^Open folder for Voting poster, A2, / }));
    expect(reveal).toHaveBeenCalledWith("x", "voting-poster-a2-20270117-0800-bleed-cmyk.pdf");
  });

  it("hides Open folder when the studio runs on another computer", async () => {
    settings.mockResolvedValue({ ...gs(true), canOpenFolder: false });
    seed(TICKED);
    files.mockResolvedValue([{ name: "a.pdf", size: 10, modified: "2027-01-17T08:00:00.000Z", cmyk: false, bleed: false }]);
    view();
    const row = await screen.findByRole("listitem", { name: "a.pdf" });
    await waitFor(() => expect(qc.getQueryData(queryKeys.settings)).toBeDefined());
    expect(within(row).getByRole("link", { name: "Download a.pdf" })).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: /^Open folder/ })).not.toBeInTheDocument();
  });
});
