import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTheme } from "@/themes/registry";
import { sampleProject } from "./fixtures.js";
import { resolveTexts } from "./project.js";
import { assetUrl, ensureThemeFonts, renderPages } from "./renderPages.js";
import { optionsWithDefaults, optionValue, paperOf } from "./options.js";

const theme = getTheme("sunflower");
const pieceOf = (id) => theme.pieces.find((p) => p.id === id);
const project = () => ({ ...sampleProject({ lang: "en" }), id: "putri-yoga" });

// jsdom loads neither stylesheets nor images: answer at once so the caps never wait.
class FakeImage {
  set src(v) {
    this._src = v;
    setTimeout(() => (/missing/.test(v) ? this.onerror?.() : this.onload?.()), 0);
  }
  get src() { return this._src; }
}

beforeEach(() => {
  vi.stubGlobal("Image", FakeImage);
  // jsdom has no SVG text layout (the voting poster's fit measures its questions)
  if (!SVGElement.prototype.getComputedTextLength) SVGElement.prototype.getComputedTextLength = () => 0;
});
afterEach(() => {
  document.body.innerHTML = "";
});

describe("renderPages", () => {
  it("appends one .page per page of an SVG piece, sized in mm", async () => {
    const el = document.createElement("div");
    const { pages, warnings } = await renderPages(el, { piece: "keepsake-set", project: project(), theme, capMs: 50 });
    const divs = el.querySelectorAll(":scope > .page");
    expect(pages.length).toBeGreaterThan(0);
    expect(divs).toHaveLength(pages.length);
    expect(divs[0].style.width).toBe(`${pages[0].w}mm`);
    expect(divs[0].style.height).toBe(`${pages[0].h}mm`);
    expect(divs[0].querySelector("svg")).not.toBeNull();
    expect(divs[0].shadowRoot).toBeNull();
    expect(Array.isArray(warnings)).toBe(true);
  });

  it("puts each HTML page in its own shadow root with a .page-box", async () => {
    const el = document.createElement("div");
    const { pages } = await renderPages(el, { piece: pieceOf("invitation-flat"), project: project(), theme, paperId: "a4", capMs: 50 });
    const divs = el.querySelectorAll(":scope > .page");
    expect(divs).toHaveLength(pages.length);
    const root = divs[0].shadowRoot;
    expect(root).not.toBeNull();
    const box = root.querySelector(".page-box");
    expect(box).not.toBeNull();
    expect(box.style.width).toBe(`${pages[0].w}mm`);
    expect(root.querySelector("style").textContent).toBe(pieceOf("invitation-flat").css || "");
    expect(el.isConnected).toBe(false); // the off-screen holder is gone again
  });

  it("adds the studio bleed, but never to a piece with its own", async () => {
    const el = document.createElement("div");
    const plain = await renderPages(el, { piece: "voting-poster", project: project(), theme, capMs: 50 });
    const bled = await renderPages(el, { piece: "voting-poster", project: project(), theme, bleed: true, capMs: 50 });
    expect(bled.pages[0].w).toBe(plain.pages[0].w + 16);
    const banner = await renderPages(el, { piece: "welcome-banner", project: project(), theme, bleed: true, capMs: 50 });
    expect(banner.pages[0].w).toBe(760);
  });

  it("sizes a paperFor piece from its options", async () => {
    const p = project();
    p.pieces = { "welcome-banner": { inOrder: true, options: { widthCm: 60, heightCm: 90 } } };
    const el = document.createElement("div");
    const { pages } = await renderPages(el, { piece: "welcome-banner", project: p, theme, capMs: 50 });
    expect([pages[0].w, pages[0].h]).toEqual([610, 910]);
  });

  it("only mounts the first pages when maxPages is set", async () => {
    const el = document.createElement("div");
    const { pages } = await renderPages(el, { piece: "guest-book", project: project(), theme, maxPages: 1, capMs: 50 });
    expect(pages.length).toBeGreaterThan(1);
    expect(el.querySelectorAll(":scope > .page")).toHaveLength(1);
  });

  it("warns when a photo doesn't load", async () => {
    const p = project();
    p.photos = ["missing.jpg"];
    const el = document.createElement("div");
    const { warnings } = await renderPages(el, {
      piece: "keepsake-props", project: p, theme, capMs: 50, assetUrl: (f) => assetUrl(p.id, f, { preview: true }),
    });
    expect(warnings).toContain("A photo didn't load: missing.jpg");
  });

  it("throws a readable error for an unknown paper or piece", async () => {
    const el = document.createElement("div");
    await expect(renderPages(el, { piece: "voting-poster", project: project(), theme, paperId: "zz", capMs: 50 })).rejects.toThrow(/can't be printed on paper zz/);
    await expect(renderPages(el, { piece: "nope", project: project(), theme, capMs: 50 })).rejects.toThrow(/has no piece nope/);
  });
});

describe("ensureThemeFonts", () => {
  const linkOf = (href) => [...document.head.querySelectorAll('link[rel="stylesheet"]')].find((l) => l.getAttribute("href") === href);
  afterEach(() => {
    for (const l of document.head.querySelectorAll("link[data-theme-fonts]")) l.remove();
  });

  it("links a stylesheet once and reuses the load", async () => {
    const first = ensureThemeFonts("/themes/ok/fonts.css");
    expect(ensureThemeFonts("/themes/ok/fonts.css")).toBe(first);
    linkOf("/themes/ok/fonts.css").dispatchEvent(new Event("load"));
    await first;
    expect(document.head.querySelectorAll('link[href="/themes/ok/fonts.css"]')).toHaveLength(1);
  });

  it("tries again on the next call after a stylesheet failed to load", async () => {
    const first = ensureThemeFonts("/themes/down/fonts.css");
    linkOf("/themes/down/fonts.css").dispatchEvent(new Event("error"));
    await first;
    // the failed link is gone and a new one is made
    const again = ensureThemeFonts("/themes/down/fonts.css");
    expect(again).not.toBe(first);
    const link = linkOf("/themes/down/fonts.css");
    expect(link).toBeTruthy();
    link.dispatchEvent(new Event("load"));
    await again;
    expect(document.head.querySelectorAll('link[href="/themes/down/fonts.css"]')).toHaveLength(1);
  });

  it("tries again after a load that timed out", async () => {
    vi.useFakeTimers();
    try {
      const first = ensureThemeFonts("/themes/slow/fonts.css", { capMs: 100 });
      await vi.advanceTimersByTimeAsync(150);
      await first;
      expect(ensureThemeFonts("/themes/slow/fonts.css", { capMs: 100 })).not.toBe(first);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("assetUrl", () => {
  it("points at the photo route, with the preview size for screen", () => {
    expect(assetUrl("putri-yoga", "a b.jpg")).toBe("/api/projects/putri-yoga/photos/a%20b.jpg");
    expect(assetUrl("putri-yoga", "a.jpg", { preview: true })).toBe("/api/projects/putri-yoga/photos/a.jpg?size=preview");
  });
});

describe("options", () => {
  it("resolves defaultBy against the current style", () => {
    const gb = pieceOf("guest-book");
    const pages = gb.options.find((o) => o.key === "pages");
    const styles = Object.keys(pages.defaultBy.values);
    const other = styles.find((s) => pages.defaultBy.values[s] !== pages.default) || styles[0];
    expect(optionValue(pages, gb.options, { style: other })).toBe(pages.defaultBy.values[other]);
    expect(optionValue(pages, gb.options, { style: other, pages: 7 })).toBe(7);
  });

  it("merges counts over their defaults", () => {
    const ks = pieceOf("keepsake-set");
    const o = optionsWithDefaults(ks, { counts: { sticker: 40 } });
    expect(o.counts.sticker).toBe(40);
    expect(o.counts.bride).toBe(1);
  });

  it("picks the stored paper, else the default, else f4, else the first", () => {
    const vp = pieceOf("voting-poster");
    expect(paperOf(vp, { pieces: {} })).toBe("a3");
    expect(paperOf(vp, { pieces: { "voting-poster": { paper: vp.papers.at(-1).id } } })).toBe(vp.papers.at(-1).id);
    expect(paperOf(vp, { pieces: { "voting-poster": { paper: "nope" } } })).toBe("a3");
  });

  // The preview and the export hand pieces resolved options; every piece must draw exactly what
  // it draws from no options at all, so resolving never changes a print.
  it.each(theme.pieces.map((p) => [p.id]))("%s renders the same from resolved defaults", (id) => {
    const piece = pieceOf(id);
    const p = project();
    const paper = typeof piece.paperFor === "function" ? piece.paperFor({}) : piece.papers.find((x) => x.id === paperOf(piece, p));
    const ctx = (options) => ({
      project: p, texts: resolveTexts(theme.texts, p.lang, p.texts), options, paper, lang: p.lang, theme, assetUrl: (f) => f,
    });
    expect(piece.render(ctx(optionsWithDefaults(piece, {})))).toEqual(piece.render(ctx({})));
  });
});
