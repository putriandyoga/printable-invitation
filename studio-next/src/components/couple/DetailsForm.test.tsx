import type { ReactNode } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/services/api/apiError";

vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: ReactNode }) => <a href={href} {...r}>{children}</a> }));
const update = vi.fn();
const get = vi.fn();
const uploadPhoto = vi.fn();
vi.mock("@/services/api/projects", () => ({
  projectsService: {
    update: (...a: unknown[]) => update(...a),
    get: (...a: unknown[]) => get(...a),
    uploadPhoto: (...a: unknown[]) => uploadPhoto(...a),
    photoUrl: (id: string, f: string) => `/api/projects/${id}/photos/${f}`,
  },
}));

import { queryKeys } from "@/hooks/queryKeys";
import { draftKey, heldKey } from "@/hooks/useSaveProject";
import ConflictBanner from "./ConflictBanner";
import RestoreBanner, { RestoredNote } from "./RestoreBanner";
import { CoupleProvider, useCouple } from "./CoupleProvider";
import DetailsForm from "./DetailsForm";
import SaveStatus from "./SaveStatus";

const ev = (id: string, type: string, name: string) => ({ id, type, name, date: "", start: "", end: "", venue: "", address: "", mapUrl: "", qr: "", map: "" });
const person = (short: string) => ({ short, full: "", title: "", father: "", mother: "", relation: "", nickname: "", nicknamePrefix: "", instagram: "" });
const base = () => ({
  id: "x", themeId: "sunflower", lang: "id", updatedAt: "t1", photos: [], photoMeta: {}, families: [], rsvpBy: "", texts: {}, pieces: {},
  religious: { bismillah: false, islamic: false },
  couple: { bride: person("Nadia"), groom: person("Yoga") },
  events: [ev("akad", "akad", "Akad nikah"), ev("resepsi", "resepsi", "Resepsi")],
});

let qc: QueryClient;
function Bar() {
  const { status, error, reload } = useCouple();
  return (<><SaveStatus status={status} error={error} />{status === "conflict" && <ConflictBanner onReload={reload} />}</>);
}
const view = () => render(
  <QueryClientProvider client={qc}><CoupleProvider id="x"><Bar /><DetailsForm /></CoupleProvider></QueryClientProvider>,
);
const lastSaved = () => update.mock.calls.at(-1)![0];

beforeEach(() => {
  update.mockReset().mockImplementation(async (p) => ({ ...p, updatedAt: "t2" }));
  get.mockReset();
  uploadPhoto.mockReset();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(queryKeys.project("x"), base());
});

describe("DetailsForm", () => {
  it("gives the parents' examples in the couple's language, a daughter's and a son's", () => {
    view();
    const bride = within(screen.getByRole("group", { name: "Bride's parents" }));
    const groom = within(screen.getByRole("group", { name: "Groom's parents" }));
    expect(bride.getByLabelText("Father")).toHaveAttribute("placeholder", "Bapak …");
    expect(bride.getByLabelText("Mother")).toHaveAttribute("placeholder", "Ibu …");
    expect(bride.getByLabelText("Relation")).toHaveAttribute("placeholder", "Putri pertama dari");
    expect(groom.getByLabelText("Relation")).toHaveAttribute("placeholder", "Putra pertama dari");
    expect(within(screen.getByRole("group", { name: "Bride" })).getByLabelText("Nickname intro")).toHaveAttribute("placeholder", "biasa disapa");
  });

  it("gives English examples for an English couple", () => {
    qc.setQueryData(queryKeys.project("x"), { ...base(), lang: "en" });
    view();
    const groom = within(screen.getByRole("group", { name: "Groom's parents" }));
    expect(groom.getByLabelText("Father")).toHaveAttribute("placeholder", "Mr. …");
    expect(groom.getByLabelText("Relation")).toHaveAttribute("placeholder", "First son of");
    expect(within(screen.getByRole("group", { name: "Groom" })).getByLabelText("Nickname intro")).toHaveAttribute("placeholder", "known as");
  });

  it("names the event on each Remove button", () => {
    view();
    expect(screen.getByRole("button", { name: "Remove Akad nikah" })).toHaveTextContent("Remove event");
    expect(screen.getByRole("button", { name: "Remove Resepsi" })).toBeInTheDocument();
  });

  it("names the event on each calendar button", () => {
    view();
    expect(screen.getByRole("button", { name: "Open calendar for Akad nikah" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open calendar for Resepsi" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open calendar for Reply by" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open calendar for Date" })).not.toBeInTheDocument();
  });

  it("autosaves the bride's full name and shows Saving then Saved", async () => {
    let finish!: (p: unknown) => void;
    update.mockImplementationOnce((p) => new Promise((res) => { finish = () => res({ ...p, updatedAt: "t2" }); }));
    view();
    await userEvent.type(within(screen.getByRole("group", { name: "Bride" })).getByLabelText("Full name"), "Nadia Putri");
    expect(update).not.toHaveBeenCalled();
    // an edit waiting for the autosave already says so
    expect(screen.getByText("Saving…")).toBeInTheDocument();
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(screen.getByText("Saving…")).toBeInTheDocument();
    finish({});
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(lastSaved().couple.bride.full).toBe("Nadia Putri");
    expect(lastSaved().couple.groom.full).toBe("");
  });

  it("Save now stays usable while an edit waits, saves at once, and is disabled while sending", async () => {
    let finish!: () => void;
    update.mockImplementationOnce((p) => new Promise((res) => { finish = () => res({ ...p, updatedAt: "t2" }); }));
    view();
    await userEvent.type(within(screen.getByRole("group", { name: "Bride" })).getByLabelText("Full name"), "Nadia");
    const saveNow = screen.getByRole("button", { name: "Save now" });
    expect(screen.getByText("Saving…")).toBeInTheDocument();
    expect(saveNow).toBeEnabled();
    await userEvent.click(saveNow);
    expect(update).toHaveBeenCalledTimes(1);
    expect(lastSaved().couple.bride.full).toBe("Nadia");
    expect(saveNow).toBeDisabled();
    finish();
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(saveNow).toBeEnabled();
  });

  it("Resepsi only hides the akad fields and saves one event", async () => {
    view();
    expect(screen.getByText(/1\. Akad nikah/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Resepsi only" }));
    expect(screen.queryByText(/Akad nikah/)).not.toBeInTheDocument();
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(lastSaved().events).toHaveLength(1);
    expect(lastSaved().events[0].type).toBe("resepsi");
    expect(lastSaved().hiddenEvents).toHaveLength(1);
  });

  it("restores the akad details after a reload", async () => {
    const seeded = base();
    seeded.events[0] = { ...seeded.events[0], venue: "Masjid Agung", date: "2027-01-16", start: "07.30" };
    qc.setQueryData(queryKeys.project("x"), seeded);
    const first = view();
    await userEvent.click(screen.getByRole("radio", { name: "Resepsi only" }));
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    const saved = lastSaved();
    first.unmount();
    // a fresh page: new cache holding only what was saved
    qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(queryKeys.project("x"), { ...saved, updatedAt: "t2" });
    view();
    expect(screen.queryByText(/Akad nikah/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Akad and Resepsi" }));
    const akad = document.querySelector('[data-event="akad"]') as HTMLElement;
    expect(within(akad).getByLabelText("Venue")).toHaveValue("Masjid Agung");
    expect(within(akad).getByLabelText("Date")).toHaveValue("16/01/2027");
    expect(within(akad).getByLabelText("Start")).toHaveValue("07.30");
    await waitFor(() => expect(lastSaved().hiddenEvents).toEqual([]), { timeout: 3000 });
  });

  it("shows the formatted day under an event date", async () => {
    view();
    const first = document.querySelector('[data-event="akad"]') as HTMLElement;
    await userEvent.type(within(first).getByLabelText("Date"), "17/01/2027");
    expect(within(first).getByText("Minggu, 17 Januari 2027")).toBeInTheDocument();
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(lastSaved().events[0].date).toBe("2027-01-17");
  });

  it("saves one family per line and drops blank lines", async () => {
    view();
    await userEvent.type(screen.getByLabelText("Families"), "Keluarga A{Enter}{Enter}Keluarga B{Enter}");
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(lastSaved().families).toEqual(["Keluarga A", "Keluarga B"]);
  });

  it("shows the conflict banner on a 409 and reloads", async () => {
    update.mockRejectedValueOnce(new ApiError("changed", { status: 409, code: "conflict" }));
    const server = { ...base(), updatedAt: "t9", couple: { bride: person("Server"), groom: person("Yoga") } };
    get.mockResolvedValue(server);
    view();
    await userEvent.type(screen.getByLabelText("Language"), "{Enter}");
    await userEvent.type(within(screen.getByRole("group", { name: "Bride" })).getByLabelText("Title"), "S");
    expect(await screen.findByText("This couple was changed in another tab", {}, { timeout: 3000 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reload" }));
    await waitFor(() => expect(screen.queryByText("This couple was changed in another tab")).not.toBeInTheDocument());
    expect(within(screen.getByRole("group", { name: "Bride" })).getByLabelText("Short name")).toHaveValue("Server");
  });

  it("offers a QR and a map upload per event and stores the returned file", async () => {
    uploadPhoto.mockResolvedValue({ file: "qr-1.png" });
    view();
    expect(screen.getByLabelText("Upload location QR for Akad nikah")).toBeInTheDocument();
    expect(screen.getByLabelText("Upload venue map for Akad nikah")).toBeInTheDocument();
    expect(screen.getByLabelText("Upload location QR for Resepsi")).toBeInTheDocument();
    const file = new File(["x"], "qr.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText("Upload location QR for Resepsi"), file);
    await waitFor(() => expect(uploadPhoto).toHaveBeenCalledWith("x", file, "qr"));
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(lastSaved().events[1].qr).toBe("qr-1.png");
    expect(lastSaved().photos).toEqual([]);
  });

  it("lets an event's QR be picked from the couple's photos and the other events' QRs (an old project kept its QR among the photos)", async () => {
    qc.setQueryData(queryKeys.project("x"), { ...base(), photos: ["prewed.jpg", "lokasi-qr.png"], events: [{ ...ev("akad", "akad", "Akad nikah"), qr: "akad-qr.png" }, ev("resepsi", "resepsi", "Resepsi")] });
    view();
    const pick = screen.getByLabelText("Pick the location QR for Resepsi from this couple's pictures");
    expect([...pick.querySelectorAll("option")].map((o) => o.textContent)).toEqual(["Pick a picture…", "prewed.jpg", "lokasi-qr.png", "akad-qr.png"]);
    await userEvent.selectOptions(pick, "lokasi-qr.png");
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(lastSaved().events[1].qr).toBe("lokasi-qr.png");
    // the akad's own QR is not offered to itself
    const own = screen.getByLabelText("Pick the location QR for Akad nikah from this couple's pictures");
    expect([...own.querySelectorAll("option")].map((o) => o.textContent)).not.toContain("akad-qr.png");
  });

  it("offers no picker when the couple has no other picture", () => {
    view();
    expect(screen.queryByLabelText("Pick the location QR for Resepsi from this couple's pictures")).not.toBeInTheDocument();
  });
});

describe("Details section nav", () => {
  it("lists the sections and scrolls to the one picked", async () => {
    qc.setQueryData(queryKeys.project("x"), base());
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    view();
    const nav = screen.getByRole("navigation", { name: "Details sections" });
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual(["Couple", "Parents", "Events", "Families", "Religious and language"]);
    expect(within(nav).getByRole("link", { name: "Couple" })).toHaveAttribute("aria-current", "location");
    await userEvent.click(within(nav).getByRole("link", { name: "Events" }));
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(document.getElementById("details-events"));
    expect(within(nav).getByRole("link", { name: "Events" })).toHaveAttribute("aria-current", "location");
  });
});

describe("restoring unsaved edits", () => {
  function Restore() {
    const { draft, restoreDraft, discardDraft, restored, dismissRestored } = useCouple();
    return <>{draft && <RestoreBanner draft={draft} onRestore={restoreDraft} onDiscard={discardDraft} />}{restored && <RestoredNote result={restored} onClose={dismissRestored} />}</>;
  }
  // another tab's edits, on the copy it last saw
  const leave = (from = base(), edit = (p: ReturnType<typeof base>) => ({ ...p, couple: { ...p.couple, bride: { ...p.couple.bride, full: "Nadia Putri" } } })) => {
    localStorage.setItem(draftKey("x", "closed"), JSON.stringify({ tab: "closed", at: Date.now(), base: from, project: edit(from), removed: [] }));
  };
  const open = () => render(<QueryClientProvider client={qc}><CoupleProvider id="x"><Restore /><DetailsForm /></CoupleProvider></QueryClientProvider>);
  const fullName = () => within(screen.getByRole("group", { name: "Bride" })).getByLabelText("Full name");

  beforeEach(() => localStorage.clear());

  it("offers the edits a closed tab left, and Restore puts them in the form and saves them", async () => {
    leave();
    open();
    expect(screen.getByText("Restore unsaved edits?")).toBeInTheDocument();
    expect(fullName()).toHaveValue("");
    await userEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(screen.queryByText("Restore unsaved edits?")).not.toBeInTheDocument();
    expect(screen.getByText("Restored 1 change")).toBeInTheDocument();
    expect(fullName()).toHaveValue("Nadia Putri");
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(lastSaved().couple.bride.full).toBe("Nadia Putri");
    expect(lastSaved().updatedAt).toBe("t1");
    await waitFor(() => expect(Object.keys(localStorage)).toEqual([]));
  });

  it("says it in the singular when it keeps one change", () => {
    qc.setQueryData(queryKeys.project("x"), { ...base(), updatedAt: "t4", rsvpBy: "2027-02-02" });
    leave(base(), (p) => ({ ...p, rsvpBy: "2027-01-01", couple: { ...p.couple, bride: { ...p.couple.bride, full: "Nadia Putri" } } }));
    open();
    expect(screen.getByText(/Restore puts back 1 change, and keeps the newer version of 1 that was changed there too;/)).toBeInTheDocument();
  });

  it("says how many changes it kept from a newer saved copy", async () => {
    qc.setQueryData(queryKeys.project("x"), { ...base(), updatedAt: "t4", rsvpBy: "2027-02-02", couple: { ...base().couple, bride: { ...base().couple.bride, full: "Nadia Ayu" } } });
    leave(base(), (p) => ({ ...p, rsvpBy: "2027-01-01", couple: { ...p.couple, bride: { ...p.couple.bride, full: "Nadia Putri", title: "S.T." } } }));
    open();
    expect(screen.getByText(/Restore puts back 1 change, and keeps the newer version of 2 that were changed there too;/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(screen.getByText("Restored 1 change")).toBeInTheDocument();
    expect(screen.getByText(/2 changes were left out/)).toBeInTheDocument();
    expect(fullName()).toHaveValue("Nadia Ayu");
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
    expect(lastSaved()).toMatchObject({ updatedAt: "t4", rsvpBy: "2027-02-02" });
    expect(lastSaved().couple.bride).toMatchObject({ full: "Nadia Ayu", title: "S.T." });
  });

  it("Discard keeps the saved copy", async () => {
    leave();
    open();
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.queryByText("Restore unsaved edits?")).not.toBeInTheDocument();
    expect(fullName()).toHaveValue("");
    expect(localStorage.getItem(heldKey("x", "closed"))).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });

  it("offers nothing when nothing was left", () => {
    open();
    expect(screen.queryByText("Restore unsaved edits?")).not.toBeInTheDocument();
  });
});
