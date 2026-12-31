import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCoupleTab } from "@/stores/coupleTab";
import CheckList, { fixesFor, fixesForAll, reveal } from "./CheckList";

beforeEach(() => useCoupleTab.setState({ pieceId: null }));
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

const tabs = (w: string, places: string[] = []) => fixesFor(w, places).map((f) => f.tab);

// Every warning wording the engine, the pieces and the export can give, its ${…} filled in
const src = path.join(process.cwd(), "src");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(js|ts)$/.test(n) && !/\.test\.|widths\.js$/.test(n) ? [p] : [];
  });
function emitted(): string[] {
  const out = new Set<string>();
  const sources = [...files(path.join(src, "engine")), ...files(path.join(src, "themes")), path.join(src, "server", "export.ts")];
  for (const f of sources) {
    const text = readFileSync(f, "utf8");
    // pieces' warnings and notes; engine/warnings.js and photoWarnings.js collect theirs in out
    const own = /engine[\\/](warnings|photoWarnings)\.js$/.test(f) ? "|out" : "";
    const re = new RegExp(`(?:(?:warnings|notes${own})\\.push\\(|warning: )(\`[^\`]*\`|"[^"]*")`, "g");
    for (const m of text.matchAll(re)) {
      out.add(
        m[1]
          .slice(1, -1)
          .replace(/\$\{whatIs\([^}]*\)\}/g, "The photo")
          .replace(/\$\{[^}]*\}/g, "x"),
      );
    }
  }
  return [...out];
}

describe("CheckList", () => {
  it("knows where each kind of warning is fixed", () => {
    expect(tabs("The brochure's programme still shows the sample: change it in the Texts tab")).toEqual(["texts"]);
    expect(tabs("The poster has no questions: add 4 to 8 lines to its questions text")).toEqual(["texts"]);
    expect(tabs("The poster looks empty with fewer than 4 questions")).toEqual(["texts"]);
    expect(tabs("No pre-wedding photos yet: the prints show placeholders. Add photos in the Photos tab.")).toEqual(["photos"]);
    expect(fixesFor("No event date yet: the invitation prints without a date")).toEqual([{ tab: "details", label: "Add it in Details", target: "details-events" }]);
    expect(tabs("No reply-by date yet: the details card and RSVP print without one")).toEqual(["details"]);
    expect(tabs("None of the chosen photos are left: the prints show placeholders. Choose again in Pieces.")).toEqual(["pieces"]);
    expect(fixesFor("A name is too long and prints smaller than 7 pt")).toEqual([{ tab: "details", label: "Check the names in Details", target: "details-couple" }]);
    expect(tabs("A name on the tick boxes is too long and prints smaller than 7 pt")).toEqual(["details"]);
    expect(tabs('"Gedung Serbaguna Masjid Agung Al-Ikhlas" is too long and prints smaller than 7 pt')).toEqual(["details", "texts"]);
    expect(tabs("Invitation supports akad and resepsi events; this couple has a resepsi only")).toEqual(["details"]);
    expect(fixesFor("Menu cards isn't available in Indonesian yet")[0]).toMatchObject({ tab: "details", target: "details-religious" });
  });

  it("sends a soft or missing photo to Photos, and a QR code or map to Details", () => {
    expect(tabs("The photo a.jpg prints at about 120 dpi in its slot, under 200 dpi, so it may look soft. Use a larger file.")).toEqual(["photos"]);
    expect(tabs("The QR code qr.png prints at about 90 dpi in its slot, under 200 dpi, so it may look soft. Use a larger file.")).toEqual(["details"]);
    expect(tabs("The map map.png prints at about 90 dpi in its slot, under 200 dpi, so it may look soft. Use a larger file.")).toEqual(["details"]);
    expect(tabs("A photo didn't load: a.jpg", ["qr.png"])).toEqual(["photos"]);
    expect(tabs("A photo didn't load: qr.png", ["qr.png"])).toEqual(["details"]);
  });

  it("gives no link where she can't fix it in the couple, or for a wording it doesn't know", () => {
    expect(fixesFor("CMYK needs Ghostscript, which isn't installed. The RGB PDF was saved.")).toEqual([]);
    expect(fixesFor("CMYK conversion failed: gs exited 1")).toEqual([]);
    expect(fixesFor("Something new the engine says")).toEqual([]);
  });

  it("has a place for every warning the engine and the export can give, but CMYK", () => {
    const all = emitted();
    expect(all.length).toBeGreaterThan(30);
    const none = all.filter((w) => !fixesFor(w).length);
    expect(none.sort()).toEqual(["CMYK conversion failed: x", "CMYK needs Ghostscript, which isn't installed. The RGB PDF was saved."]);
  });

  it("shares one link per tab, an Open link when two warnings are fixed there in different ways", () => {
    expect(fixesForAll(["No event date yet: the cards print without a date", "No reply-by date yet: the details card and RSVP print without one"])).toEqual([
      { tab: "details", label: "Add it in Details", target: "details-events" },
    ]);
    expect(fixesForAll(["No event date yet: the cards print without a date", "A name is too long and prints smaller than 7 pt"])).toEqual([{ tab: "details", label: "Open Details" }]);
  });

  it("links each piece to where its warnings are fixed, with that piece open", async () => {
    render(
      <CheckList
        groups={[
          { pieceId: "brochure", name: "Brochure", warnings: ["No event date yet: the brochure prints without a date", "The brochure's programme still shows the sample: change it in the Texts tab"] },
          { pieceId: "menu", name: "Menu cards", warnings: [], error: "timeout" },
          { pieceId: "invitation", name: "Invitation", warnings: [] },
        ]}
      />,
    );
    const brochure = screen.getByRole("listitem", { name: "Brochure" });
    expect(within(brochure).getAllByRole("link").map((l) => [l.textContent?.trim(), l.getAttribute("href")])).toEqual([
      ["Add it in Details", "?tab=details"],
      ["Edit its wording", "?tab=texts"],
    ]);
    // an export error has nothing to change in Pieces
    const menu = screen.getByRole("listitem", { name: "Menu cards" });
    expect(within(menu).getByText("The export failed: timeout")).toBeInTheDocument();
    expect(within(menu).queryByRole("link")).not.toBeInTheDocument();
    await userEvent.click(within(brochure).getByRole("link", { name: "Edit its wording: Brochure" }));
    expect(useCoupleTab.getState().pieceId).toBe("brochure");
    expect(screen.queryByRole("listitem", { name: "Invitation" })).not.toBeInTheDocument();
  });

  it("once the tab opens, scrolls to the section and moves focus there", () => {
    vi.useFakeTimers();
    const scrolled = vi.fn();
    reveal({ tab: "details", target: "details-events" });
    // the Details tab opens and renders its sections a moment later
    document.body.innerHTML = `<div role="tablist"><button role="tab" id="r1-tab-details" aria-selected="true">Details</button></div><div id="details-events">Events</div>`;
    const section = document.getElementById("details-events")!;
    section.scrollIntoView = scrolled;
    act(() => void vi.advanceTimersByTime(100));
    expect(scrolled).toHaveBeenCalledWith({ block: "start" });
    expect(document.activeElement).toBe(section);
    expect(section).toHaveAttribute("tabindex", "-1");
  });

  it("without a section, moves focus to the opened tab", () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<div role="tablist"><button role="tab" id="r1-tab-export" aria-selected="true">Export</button><button role="tab" id="r1-tab-texts" aria-selected="false">Texts</button></div>`;
    reveal({ tab: "texts" });
    act(() => void vi.advanceTimersByTime(60));
    expect(document.activeElement).toBe(document.body);
    const texts = document.getElementById("r1-tab-texts")!;
    texts.setAttribute("aria-selected", "true");
    act(() => void vi.advanceTimersByTime(60));
    expect(document.activeElement).toBe(texts);
  });
});
