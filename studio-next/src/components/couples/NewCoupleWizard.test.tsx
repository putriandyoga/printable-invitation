import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const create = vi.fn();
const uploadPhoto = vi.fn();
vi.mock("@/services/api/projects", () => ({
  projectsService: { create: (...a: unknown[]) => create(...a), uploadPhoto: (...a: unknown[]) => uploadPhoto(...a) },
}));
const theme = (id: string, name: string, extra = {}) => ({ id, name, description: `${name} desc`, preview: `/${id}.png`, fontsHref: "", pieces: [{ id: "x" }], stocks: [], ...extra });
vi.mock("@/services/api/themes", () => ({
  themesService: { list: async () => [theme("sunflower", "Sunflower Romance"), theme("emerald", "Emerald Arabesque", { suggestsIslamic: true })] },
}));

import NewCoupleWizard from "./NewCoupleWizard";

const view = () => render(<QueryClientProvider client={new QueryClient()}><NewCoupleWizard /></QueryClientProvider>);
const next = () => screen.getByRole("button", { name: /next/i });

async function toDetails(themeName = "Sunflower Romance") {
  await userEvent.click(await screen.findByRole("radio", { name: themeName }));
  await userEvent.click(next());
}
async function fillDetails() {
  await userEvent.type(screen.getByLabelText(/bride's short name/i), "Nadia");
  await userEvent.type(screen.getByLabelText(/groom's short name/i), "Yoga");
  await userEvent.click(screen.getByRole("button", { name: /language/i }));
  await userEvent.click(screen.getByRole("option", { name: "English" }));
}

beforeEach(() => {
  push.mockReset(); create.mockReset(); uploadPhoto.mockReset();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }));
});

describe("NewCoupleWizard", () => {
  it("step 1 shows every theme and Next stays disabled until one is picked", async () => {
    view();
    expect(await screen.findByRole("radio", { name: "Sunflower Romance" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Emerald Arabesque" })).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await userEvent.click(screen.getByRole("radio", { name: "Sunflower Romance" }));
    expect(next()).toBeEnabled();
  });

  it("keeps Next in a bar at the foot of the screen that names the chosen theme", async () => {
    view();
    const bar = await screen.findByTestId("wizard-actions");
    expect(bar).toHaveClass("sticky", "bottom-0");
    expect(bar).toHaveTextContent("Click a theme to choose it.");
    await userEvent.click(await screen.findByRole("radio", { name: "Emerald Arabesque" }));
    expect(bar).toHaveTextContent("Chosen: Emerald Arabesque");
    expect(bar).toContainElement(next());
  });

  it("Enter in a name box goes on to the photos once the basics are filled", async () => {
    view();
    await toDetails();
    await userEvent.type(screen.getByLabelText(/bride's short name/i), "Nadia{Enter}");
    expect(screen.getByText("Enter the groom's short name.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/groom's short name/i), "Yoga");
    await userEvent.click(screen.getByRole("button", { name: /language/i }));
    await userEvent.click(screen.getByRole("option", { name: "English" }));
    await userEvent.type(screen.getByLabelText(/groom's short name/i), "{Enter}");
    expect(screen.getByText("Pre-wedding photos")).toBeInTheDocument();
  });

  it("the Enter that ends an IME composition stays on the step", async () => {
    view();
    await toDetails();
    await fillDetails();
    const groom = screen.getByLabelText(/groom's short name/i);
    fireEvent.keyDown(groom, { key: "Enter", isComposing: true });
    fireEvent.keyDown(groom, { key: "Enter", keyCode: 229 });
    expect(screen.getByText("Who is getting married?")).toBeInTheDocument();
    fireEvent.keyDown(groom, { key: "Enter" });
    expect(screen.getByText("Pre-wedding photos")).toBeInTheDocument();
  });

  it("a control focused under the sticky bar scrolls up past it, the bar's own buttons not", async () => {
    view();
    const card = await screen.findByRole("radio", { name: "Sunflower Romance" });
    const section = card.closest("section")!;
    expect(section.className).toMatch(/\[&_\[role=radio\]\]:scroll-mb-24/);
    expect(section.className).toMatch(/\[&_button\]:scroll-mb-24/);
    expect(screen.getByTestId("wizard-actions")).not.toContainElement(section);
    await toDetails();
    expect(screen.getByLabelText(/bride's short name/i).closest("section")!.className).toMatch(/\[&_input\]:scroll-mb-24/);
  });

  it("step 2 needs both names and a language", async () => {
    view();
    await toDetails();
    await userEvent.click(next());
    expect(screen.getByText("Enter the bride's short name.")).toBeInTheDocument();
    expect(screen.getByText("Choose a language.")).toBeInTheDocument();
    expect(screen.getByText(/Choose a language/, { selector: "[role=alert]" })).toBeInTheDocument();
    await fillDetails();
    await userEvent.click(next());
    expect(screen.getByText("Pre-wedding photos")).toBeInTheDocument();
  });

  it("shows the Islamic hint only for a theme that suggests it", async () => {
    view();
    await toDetails("Emerald Arabesque");
    expect(screen.getByText("This theme suits Islamic wording. You can switch it on in Details.")).toBeInTheDocument();
  });

  it("no hint for other themes, and Back keeps what was typed", async () => {
    view();
    await toDetails();
    expect(screen.queryByText(/suits Islamic wording/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/bride's short name/i), "Nadia");
    await userEvent.click(screen.getByRole("button", { name: /back/i }));
    expect(screen.getByRole("radio", { name: "Sunflower Romance" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(next());
    expect(screen.getByLabelText(/bride's short name/i)).toHaveValue("Nadia");
  });

  it("creates the couple, uploads the photos, then opens it", async () => {
    create.mockResolvedValue({ id: "nadia-yoga" });
    uploadPhoto.mockResolvedValue({ file: "a.jpg" });
    view();
    await toDetails();
    await fillDetails();
    await userEvent.click(next());
    const f1 = new File(["x"], "a.jpg", { type: "image/jpeg" });
    const f2 = new File(["y"], "b.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText("Choose photos", { selector: "input" }), [f1, f2]);
    await userEvent.click(screen.getByRole("button", { name: "Create couple" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/couples/nadia-yoga"));
    expect(create).toHaveBeenCalledWith({ themeId: "sunflower", bride: "Nadia", groom: "Yoga", lang: "en" });
    expect(uploadPhoto).toHaveBeenCalledTimes(2);
    expect(uploadPhoto.mock.calls[0].slice(0, 2)).toEqual(["nadia-yoga", f1]);
  });

  it("can skip photos", async () => {
    create.mockResolvedValue({ id: "n" });
    view();
    await toDetails();
    await fillDetails();
    await userEvent.click(next());
    await userEvent.click(screen.getByRole("button", { name: "Create couple" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/couples/n"));
    expect(uploadPhoto).not.toHaveBeenCalled();
  });

  it("Remove all clears the chosen photos", async () => {
    create.mockResolvedValue({ id: "n" });
    view();
    await toDetails();
    await fillDetails();
    await userEvent.click(next());
    await userEvent.upload(screen.getByLabelText("Choose photos", { selector: "input" }), new File(["x"], "a.jpg", { type: "image/jpeg" }));
    expect(screen.queryByRole("button", { name: "Skip photos" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Remove all" }));
    await userEvent.click(screen.getByRole("button", { name: "Create couple" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/couples/n"));
    expect(uploadPhoto).not.toHaveBeenCalled();
  });

  it("keeps the couple and offers to open it when a photo fails", async () => {
    create.mockResolvedValue({ id: "n" });
    uploadPhoto.mockRejectedValue(new Error("Too big"));
    view();
    await toDetails();
    await fillDetails();
    await userEvent.click(next());
    await userEvent.upload(screen.getByLabelText("Choose photos", { selector: "input" }), new File(["x"], "a.jpg", { type: "image/jpeg" }));
    await userEvent.click(screen.getByRole("button", { name: "Create couple" }));
    expect(await screen.findByText(/Too big/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /open the couple without them/i }));
    expect(push).toHaveBeenCalledWith("/couples/n");
    expect(create).toHaveBeenCalledTimes(1);
  });
});
