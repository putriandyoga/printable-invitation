import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { projectsService } from "@/services/api/projects";
import ImportButton from "./ImportButton";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/services/api/projects", () => ({ projectsService: { importFile: vi.fn() } }));

const project = (photos: string[], events: object[] = []) => ({ id: "putri-yoga", couple: { bride: { short: "Putri" }, groom: { short: "Yoga" } }, photos, events });

const importFile = async (name: string, result: unknown) => {
  vi.mocked(projectsService.importFile).mockResolvedValue(result as never);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ImportButton />
    </QueryClientProvider>,
  );
  await userEvent.upload(screen.getByLabelText("Choose a couple file to import"), new File(["x"], name));
  return screen.findByRole("dialog", { name: "Imported Putri & Yoga" });
};

describe("ImportButton", () => {
  it("names the QR codes and maps a .zip did not carry", async () => {
    const dialog = await importFile("putri-yoga.zip", { project: project(["a.jpg"], [{ qr: "qr.png", map: "map.png" }]), missingPhotos: [], missingImages: ["qr.png", "map.png"] });
    expect(dialog).toHaveTextContent("2 QR code and map images are missing: not in the file. Upload them again in the Details tab, under Events.");
    expect(within(dialog).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["qr.png", "map.png"]);
  });

  beforeEach(() => push.mockClear());

  it("shows what arrived and opens the couple only when asked", async () => {
    const dialog = await importFile("putri-yoga.zip", { project: project(["a.jpg", "b.jpg"]), missingPhotos: [], missingImages: [] });
    expect(dialog).toHaveTextContent("2 photos imported.");
    expect(dialog).not.toHaveTextContent("missing");
    expect(push).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Open couple" }));
    expect(push).toHaveBeenCalledWith("/couples/putri-yoga");
  });

  it("names the photos that were not in the file, and the QR and map images of a .json", async () => {
    const dialog = await importFile("putri-yoga.json", {
      project: project([], [{ qr: "qr.png", map: "" }]),
      missingPhotos: ["a.jpg", "b.jpg"],
      missingImages: ["qr.png"],
    });
    expect(dialog).toHaveTextContent("0 photos imported.");
    expect(dialog).toHaveTextContent("2 photos are missing: they were not in the file.");
    expect(dialog).toHaveTextContent("a.jpg");
    expect(dialog).toHaveTextContent("b.jpg");
    expect(dialog).toHaveTextContent("1 QR code or map image is missing: a .json file carries no pictures.");
    expect(dialog).toHaveTextContent("qr.png");
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("keeps Tab inside the summary and closes on Escape wherever the focus is", async () => {
    const dialog = await importFile("putri-yoga.zip", { project: project(["a.jpg"]), missingPhotos: [], missingImages: [] });
    const open = within(dialog).getByRole("button", { name: "Open couple" });
    const close = within(dialog).getByRole("button", { name: "Close" });
    expect(open).toHaveFocus();
    await userEvent.tab();
    expect(close).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(open).toHaveFocus();
    // focus outside the dialog: Escape still closes it
    (document.activeElement as HTMLElement).blur();
    expect(document.body).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import a couple" })).toHaveFocus();
  });

  it("gives the focus back to Import a couple after Close, though the focus was dropped while importing", async () => {
    const dialog = await importFile("putri-yoga.zip", { project: project(["a.jpg"]), missingPhotos: [], missingImages: [] });
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Import a couple" })).toHaveFocus();
  });
});
