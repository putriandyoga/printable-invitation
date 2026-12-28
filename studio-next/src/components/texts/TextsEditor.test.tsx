import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn();
vi.mock("@/services/api/projects", () => ({
  projectsService: {
    update: (...a: unknown[]) => update(...a),
    get: vi.fn(),
    uploadPhoto: vi.fn(),
    photoUrl: (id: string, f: string) => `/api/projects/${id}/photos/${f}`,
  },
}));

import { queryKeys } from "@/hooks/queryKeys";
import { CoupleProvider } from "@/components/couple/CoupleProvider";
import { getTheme } from "@/themes/registry";
import type { Project } from "@/themes/types";
import TextsEditor from "./TextsEditor";
import { fromText, labelFor, shapeOf, toText } from "./texts";

const theme = getTheme("sunflower")!;
const piece = (id: string) => theme.pieces.find((p) => p.id === id)!;

let qc: QueryClient;
const seed = (over: Partial<Project> = {}) =>
  qc.setQueryData(queryKeys.project("x"), { id: "x", updatedAt: "t1", themeId: "sunflower", lang: "en", photos: [], pieces: {}, texts: {}, ...over });
function Editor({ id }: { id: string }) {
  const { data } = useQuery<Project>({ queryKey: queryKeys.project("x"), enabled: false, queryFn: () => null as never });
  return data ? <TextsEditor piece={piece(id)} project={data} theme={theme} /> : null;
}
const view = (id = "invitation-flat") =>
  render(<QueryClientProvider client={qc}><CoupleProvider id="x"><Editor id={id} /></CoupleProvider></QueryClientProvider>);
const saved = async () => {
  await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 3000 });
  return update.mock.calls.at(-1)![0] as Project;
};

beforeEach(() => {
  update.mockReset().mockImplementation(async (p) => ({ ...p, updatedAt: "t2" }));
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe("text labels", () => {
  it("uses the last key segment in sentence case", () => {
    expect(labelFor("invitation.weddingOf")).toBe("Wedding of");
    expect(labelFor("props.rsvpFields")).toBe("Rsvp fields");
    expect(labelFor("loveStory")).toBe("Our love story");
    expect(labelFor("banner.parents")).toBe("Parents");
  });

  it("round-trips lines and rows", () => {
    const rows = [["07.00", "Akad", "Vows"], ["08.00", "Resepsi", ""]];
    expect(shapeOf(rows)).toEqual({ kind: "rows", cols: 3 });
    expect(fromText(toText(rows), shapeOf(rows))).toEqual(rows);
    expect(fromText("a\n b \n\n", { kind: "lines" })).toEqual(["a", "b"]);
    expect(fromText("  ", { kind: "text" })).toBeUndefined();
  });
});

describe("TextsEditor", () => {
  it("lists the piece's text keys with human labels", () => {
    seed();
    view();
    expect(screen.getByLabelText("Wedding of")).toBeInTheDocument();
    expect(screen.queryByText(/Invitation\.wedding of/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole("textbox")).toHaveLength(piece("invitation-flat").textKeys.length);
    // the theme's wording shows as the placeholder
    expect(screen.getByLabelText("Wedding of")).toHaveAttribute("placeholder", "The wedding of");
  });

  it("saves an edit to project.texts", async () => {
    seed();
    view();
    await userEvent.type(screen.getByLabelText("Wedding of"), "Together with");
    expect((await saved()).texts["invitation.weddingOf"]).toBe("Together with");
  });

  it("saves line lists as arrays", async () => {
    seed();
    view("voting-poster");
    const key = piece("voting-poster").textKeys.find((k) => Array.isArray(theme.texts.en[k]) && !Array.isArray(theme.texts.en[k][0]))!;
    await userEvent.type(screen.getByLabelText(labelFor(key)), "One{enter}Two");
    expect((await saved()).texts[key]).toEqual(["One", "Two"]);
  });

  it("Reset removes the key", async () => {
    seed({ texts: { "invitation.weddingOf": "Mine", "invitation.amp": "+" } });
    view();
    expect(screen.getByLabelText("Wedding of")).toHaveValue("Mine");
    await userEvent.click(screen.getByRole("button", { name: "Reset wedding of" }));
    expect(screen.getByLabelText("Wedding of")).toHaveValue("");
    const p = await saved();
    expect("invitation.weddingOf" in p.texts).toBe(false);
    expect(p.texts["invitation.amp"]).toBe("+");
  });

  it("disables Reset while the theme's wording is used", () => {
    seed();
    view();
    expect(screen.getByRole("button", { name: "Reset wedding of" })).toBeDisabled();
  });
});
