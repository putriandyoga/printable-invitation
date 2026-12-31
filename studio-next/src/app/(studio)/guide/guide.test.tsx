import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { KIND_LABELS } from "@/constants/pieceKinds";
import { CORE_KINDS } from "@/engine/core/makeCorePieces.js";
import { listThemes } from "@/themes/registry";
import GuidePage, { generateStaticParams } from "./[[...slug]]/page";
import { GET } from "./img/[file]/route";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), notFound: () => { throw new Error("not found"); } }));

const DIR = path.join(process.cwd(), "docs/guide");
const SLUGS = [
  "01-setup", "02-daily", "03-new-order", "04-photos", "05-pieces-and-options",
  "06-texts", "07-export-and-printing", "08-backup-import", "09-themes", "10-troubleshooting",
];
const md = (slug: string) => readFileSync(path.join(DIR, `${slug}.md`), "utf8");
const show = async (slug?: string) => render(await GuidePage({ params: Promise.resolve({ slug: slug ? [slug] : undefined }) }));
const text = async (slug: string) => (await show(slug)).container.querySelector("article")!.textContent!;

describe("guide", () => {
  it("lists all 10 chapters on the index", async () => {
    await show();
    const list = screen.getByRole("list", { name: "Chapters" });
    const links = within(list).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(SLUGS.map((s) => `/guide/${s}`));
    expect(generateStaticParams()).toEqual([{ slug: [] }, ...SLUGS.map((s) => ({ slug: [s] }))]);
  });

  it("names every theme and every core piece kind in chapter 05", async () => {
    const body = await text("05-pieces-and-options");
    for (const theme of listThemes()) expect(body).toContain(theme.name);
    for (const kind of CORE_KINDS) expect(body).toContain(KIND_LABELS[kind as keyof typeof KIND_LABELS]);
    for (const piece of listThemes()[0].pieces) expect(body).toContain(piece.name);
  });

  it("explains printing in chapter 07", async () => {
    const body = await text("07-export-and-printing");
    expect(body).toContain("Actual size");
    expect(body).toMatch(/bleed is 3 mm/);
    expect(body).toMatch(/banner has its own bleed, 5 mm/);
    expect(body).toMatch(/print one sample/);
  });

  it("covers backups in chapter 08", async () => {
    const body = await text("08-backup-import");
    expect(body).toContain("project.json.bak");
    expect(body).toContain("Download the file and photos (.zip)");
  });

  it("has a table of contents, heading anchors, rewritten links and a next chapter", async () => {
    const { container } = await show("01-setup");
    const nav = screen.getByRole("navigation", { name: "Guide contents" });
    expect(within(nav).getByRole("link", { name: "Setting up" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("combobox", { name: "Chapter" })).toBeInTheDocument();
    expect(container.querySelector("h2#ghostscript-for-cmyk a")).toHaveAttribute("href", "#ghostscript-for-cmyk");
    expect(within(container.querySelector("article")!).getByRole("link", { name: "Troubleshooting" })).toHaveAttribute("href", "/guide/10-troubleshooting");
    expect(container.querySelector("article img")).toHaveAttribute("src", "/guide/img/settings.png");
    expect(screen.getByRole("link", { name: /Next chapter/ })).toHaveAttribute("href", "/guide/02-daily");
  });

  it("answers 404 for a chapter that doesn't exist", async () => {
    await expect(show("../README")).rejects.toThrow("not found");
  });

  it("links only to chapters, headings and images that exist, with images under 300 KB", async () => {
    const used = new Set<string>();
    for (const slug of SLUGS) {
      for (const [, image, target] of md(slug).matchAll(/(!?)\[[^\]]*\]\(([^)]+)\)/g)) {
        if (image) used.add(target);
        else expect(existsSync(path.join(DIR, target.split("#")[0])), `${slug}: ${target}`).toBe(true);
      }
    }
    for (const src of used) {
      expect(src).toMatch(/^img\/[a-z0-9-]+\.png$/);
      expect(statSync(path.join(DIR, src)).size, src).toBeLessThan(300 * 1024);
    }
    expect(readdirSync(path.join(DIR, "img")).sort()).toEqual([...used].map((s) => s.slice(4)).sort());
  });

  it("serves only the screenshots", async () => {
    const get = (file: string) => GET(new Request("http://localhost:3000/"), { params: Promise.resolve({ file }) });
    const ok = await get("settings.png");
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/png");
    for (const file of ["../01-setup.md", "..", "nope.png", "settings.png/../../01-setup.md"]) expect((await get(file)).status).toBe(404);
  });
});
