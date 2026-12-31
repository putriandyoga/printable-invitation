import { describe, expect, it } from "vitest";
import { makeCorePieces, CORE_KINDS, ART_METHODS, withArtDefaults } from "./makeCorePieces.js";
import { coreTexts, withCoreTexts, relationEn, parentsLine, textReader } from "./texts.js";
import { fitText, fitLines, textWidth, balance, wrap, emOf, EM, MIN_SIZE } from "./fitText.js";
import { checkTokens, toneFor, shapePath, CARD_SHAPES, fontOf, contrast } from "./tokens.js";
import { styleOf } from "./layout.js";
import { photoSlot, choosePhoto } from "./photoSlot.js";
import sunflowerArt, { tokens as sunflowerTokens } from "@/themes/sunflower/core-art.js";
import sunflowerTexts from "@/themes/sunflower/texts.js";
import { sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { optionsWithDefaults } from "@/engine/options.js";

const pieces = makeCorePieces("sunflower", sunflowerTokens, sunflowerArt);
const texts = withCoreTexts(sunflowerTexts);
const theme = { id: "sunflower", name: "Sunflower Romance", texts };
const byKind = (k) => pieces.find((p) => p.kind === k);
const asset = (f) => `/files/x/photos/${encodeURIComponent(f)}`;

function render(piece, project, options = {}, paperId) {
  const paper = piece.papers.find((p) => p.id === (paperId || piece.defaultPaper)) || piece.papers[0];
  return piece.render({
    project, texts: resolveTexts(texts, project.lang, project.texts), options: optionsWithDefaults(piece, options),
    paper, lang: project.lang, theme, assetUrl: asset,
  });
}
const allSvg = (out) => out.pages.map((p) => p.svg).join("\n");
const allText = (out) => allSvg(out) + "\n" + (out.warnings || []).join("\n");

// The spec's table "1. Print sizes for the core pieces".
const SPEC = {
  invitation: { card: [148, 210], sheet: [297, 210], per: 2, pages: 2 },
  "save-the-date": { card: [105, 148], sheet: [210, 297], per: 4, pages: 2 },
  "thank-you": { card: [105, 148], sheet: [210, 297], per: 4, pages: 2 },
  "table-numbers": { card: [105, 148], sheet: [210, 297], per: 4, pages: 3 },
  menu: { card: [99, 210], sheet: [297, 210], per: 3, pages: 1 },
  "favor-tags": { card: [50, 80], sheet: [210, 297], per: 12, pages: 2 },
};
// The pieces cut into cards from a sheet; the others are checked on their own below.
const CARD_KINDS = Object.keys(SPEC);
// every way a piece can lay out its cards
const VARIANTS = {
  invitation: [{}, { layout: "photo-top" }, { layout: "photo-full" }, { layout: "classic", guestLabel: true }, { layout: "photo-top", guestLabel: true }, { layout: "photo-full", guestLabel: true }],
  "save-the-date": [{}, { photo: "none" }],
  "thank-you": [{}, { photo: "none" }],
  "table-numbers": [{}, { count: 3 }],
  menu: [{}],
  "favor-tags": [{}],
  brochure: [{}, { photo: "none" }],
  "guest-book": [{ pages: 2 }, { style: "prompts", pages: 2 }, { style: "signin", pages: 2 }],
  "wish-cards": [{ sheets: 2 }, { sheets: 1, question: false }, { sheets: 1, sign: false }],
  "welcome-banner": [{}, { photo: "" }, { photo: "", widthCm: 200, heightCm: 80 }],
  "photo-prints": [{}, { layout: "framed" }, { caption: false }],
};
// the pieces that print the couple's names
const NAMED = ["invitation", "save-the-date", "thank-you", "favor-tags", "brochure", "guest-book", "wish-cards", "welcome-banner", "photo-prints"];
const variants = (kind) => VARIANTS[kind].flatMap((o) => [o, { ...o, stock: "mahogany" }]);

const LONG_GROOM = "Muhammad Yoga Adha Pratama Wicaksono";
const LONG_VENUE = "Gedung Serbaguna Masjid Agung Al-Ikhlas Kecamatan Sukmajaya";
function longProject(lang, { shortToo = false } = {}) {
  const p = sampleProject({ lang, longNames: true });
  p.couple.groom.full = LONG_GROOM;
  if (shortToo) {
    p.couple.groom.short = LONG_GROOM;
    p.couple.bride.short = "Putri Nabella Kusumawardhani Rahmadania";
  }
  p.events = p.events.map((e) => ({ ...e, venue: LONG_VENUE }));
  return p;
}

describe("makeCorePieces", () => {
  it("makes the eleven core pieces with ids equal to their kinds", () => {
    expect(pieces.map((p) => p.id)).toEqual(CORE_KINDS);
    for (const p of pieces) {
      expect(p.kind).toBe(p.id);
      expect(p.options.find((o) => o.key === "stock")).toMatchObject({ type: "choice", default: "ivory" });
      expect(p.stocks).toEqual(["ivory", "mahogany"]);
      expect(p.supports.langs).toEqual(["id", "en"]);
      expect(p.textKeys.length).toBeGreaterThan(0);
      for (const k of p.textKeys) expect(coreTexts.id, k).toHaveProperty([k]);
    }
  });

  it("gives the invitation, save the date and thank-you a photo choice with No photo, and the invitation a layout", () => {
    for (const k of ["invitation", "save-the-date", "thank-you"]) {
      const photo = byKind(k).options.find((o) => o.key === "photo");
      expect(photo, k).toMatchObject({ type: "choice", choicesFrom: "photos", default: "" });
      expect(photo.choices.map((c) => c.value)).toContain("none");
    }
    for (const k of ["table-numbers", "menu", "favor-tags", "guest-book", "wish-cards", "photo-prints"]) expect(byKind(k).options.some((o) => o.key === "photo")).toBe(false);
    expect(byKind("brochure").options.find((o) => o.key === "photo")).toMatchObject({ choicesFrom: "photos", default: "" });
    expect(byKind("welcome-banner").options.find((o) => o.key === "photo")).toMatchObject({ choicesFrom: "photos", default: "none" });
    expect(byKind("photo-prints").options.find((o) => o.key === "photos")).toMatchObject({ type: "photos", choicesFrom: "photos", default: [] });
    const layout = byKind("invitation").options.find((o) => o.key === "layout");
    expect(layout.choices.map((c) => c.value)).toEqual(["classic", "photo-top", "photo-full"]);
    expect(byKind("table-numbers").options.find((o) => o.key === "count")).toMatchObject({ type: "number", default: 10 });
  });

  it("only: makes just the kinds asked for", () => {
    const some = makeCorePieces("sunflower", sunflowerTokens, sunflowerArt, { only: ["menu", "favor-tags", "brochure"] });
    expect(some.map((p) => p.id)).toEqual(["brochure", "menu", "favor-tags"]);
    expect(makeCorePieces("x", sunflowerTokens, sunflowerArt, { only: ["nope"] })).toEqual([]);
  });

  it("refuses broken tokens with a readable message", () => {
    expect(() => makeCorePieces("x", { ...sunflowerTokens, card: "oval" }, sunflowerArt)).toThrow(/card must be one of/);
    expect(checkTokens(sunflowerTokens)).toEqual([]);
    expect(checkTokens({ palette: {}, fonts: {}, card: "rect", stocks: [] }).length).toBeGreaterThan(5);
  });

  it("prints with an art module that leaves methods out", () => {
    const bare = makeCorePieces("bare", sunflowerTokens, { motif: () => "<circle r='1'/>" });
    for (const p of bare) {
      const out = render(p, sampleProject({ lang: "id" }));
      expect(out.pages.length, p.id).toBeGreaterThan(0);
    }
    expect(Object.keys(withArtDefaults({}))).toEqual(expect.arrayContaining(ART_METHODS));
  });
});

describe.each(CARD_KINDS)("%s sheets", (kind) => {
  const piece = byKind(kind);
  const spec = SPEC[kind];

  it("renders sheets at the spec size with the cards per sheet and cut marks", () => {
    const out = render(piece, sampleProject({ lang: "id" }));
    expect(out.pages).toHaveLength(spec.pages);
    expect(out.layout.card).toEqual({ w: spec.card[0], h: spec.card[1] });
    expect(out.layout.perSheet).toBe(spec.per);
    for (const [i, page] of out.pages.entries()) {
      expect([page.w, page.h]).toEqual(spec.sheet);
      expect(page.svg).toMatch(new RegExp(`^<svg [^>]*viewBox="0 0 ${spec.sheet[0]} ${spec.sheet[1]}" width="${spec.sheet[0]}mm" height="${spec.sheet[1]}mm"`));
      const cards = (page.svg.match(/data-card="/g) || []).length;
      if (kind === "table-numbers" && i === out.pages.length - 1) expect(cards).toBe(2);
      else expect(cards).toBe(spec.per);
      expect(page.svg).toMatch(/<g class="cut-marks"><path d="M/);
      expect(page.label).toBeTruthy();
    }
  });
});

describe.each(CORE_KINDS)("%s", (kind) => {
  const piece = byKind(kind);

  it("draws well-formed SVG in every layout and stock", () => {
    for (const opts of variants(kind)) {
      for (const page of render(piece, sampleProject({ lang: "id" }), opts).pages) {
        const doc = new DOMParser().parseFromString(page.svg, "image/svg+xml");
        expect(doc.getElementsByTagName("parsererror"), JSON.stringify(opts)).toHaveLength(0);
      }
    }
  });

  it("prints names as text, never as markup", () => {
    const p = sampleProject({ lang: "id", project: { couple: { bride: { short: "<b>x</b>", full: "<b>x</b>" }, groom: { short: 'A & "B"', full: 'A & "B"' } } } });
    for (const opts of variants(kind)) {
      p.families = ["<b>fam</b>"];
      p.texts = { "core.programme": ["<b>prog</b>"], "core.menu": [["<b>c</b>", "<b>d</b>"]], "core.questions": ["<b>q</b>?"] };
      const svg = allSvg(render(piece, p, opts));
      expect(svg).not.toMatch(/<b>|<B>/);
      if (opts.caption === false) continue; // a photo with no caption prints no names
      expect(svg).toMatch(/&lt;b&gt;x&lt;\/b&gt;/i);
      expect(svg).toContain("A &amp; &quot;B&quot;");
      expect(svg).not.toContain('A & "B"');
    }
  });

  if (kind === "table-numbers") it("escapes the table label, which the couple can edit", () => {
    const p = sampleProject({ lang: "id" });
    p.texts = { "core.table": '<b>Meja</b> & "VIP"' };
    const svg = allSvg(render(piece, p, {}));
    expect(svg).not.toContain("<b>");
    expect(svg).toMatch(/&lt;B&gt;MEJA&lt;\/B&gt; &amp; &quot;VIP&quot;|&lt;b&gt;Meja&lt;\/b&gt; &amp; &quot;VIP&quot;/);
  });

  it("prints English with no Indonesian words", () => {
    for (const islamic of [false, true]) {
      for (const opts of variants(kind)) {
        const out = allText(render(piece, sampleProject({ lang: "en", islamic, bismillah: islamic }), opts));
        for (const word of ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut"]) {
          expect(out, `${word} in ${JSON.stringify(opts)}`).not.toContain(word);
        }
      }
    }
  });

  it("prints no akad for a resepsi-only couple", () => {
    for (const lang of ["id", "en"]) {
      for (const opts of variants(kind)) {
        const out = allSvg(render(piece, sampleProject({ lang, resepsiOnly: true }), opts));
        expect(out).not.toMatch(/akad/i);
        expect(out).not.toContain("Wedding vows");
      }
    }
  });

  it("keeps religious lines off unless the couple turns them on", () => {
    for (const lang of ["id", "en"]) {
      for (const opts of variants(kind)) {
        const out = allSvg(render(piece, sampleProject({ lang }), opts));
        for (const word of ["Assalamu", "InsyaAllah", "Allah", "Bismillah", "Wassalam", "Jazakumullah"]) expect(out, `${lang} ${word}`).not.toContain(word);
      }
    }
  });

  it("fits the long-name fixture inside every text box and the safe area", () => {
    for (const lang of ["id", "en"]) {
      for (const shortToo of [false, true]) {
        for (const opts of variants(kind)) {
          const out = render(piece, longProject(lang, { shortToo }), { ...opts, guestLabel: true });
          const { card, boxes, faces } = out.layout;
          if (opts.caption !== false) expect(boxes.length).toBeGreaterThan(0);
          for (const b of boxes) {
            const where = `${lang} ${JSON.stringify(opts)} ${b.side} ${b.id} "${b.text}"`;
            expect(b.est, where).toBeLessThanOrEqual(b.w + 0.01);
            expect(b.x, where).toBeGreaterThanOrEqual(-0.01);
            const face = faces[b.side];
            expect(b.x + b.w, where).toBeLessThanOrEqual((face.w ?? card.w) + 0.01);
            expect(b.y, where).toBeGreaterThanOrEqual(-0.01);
            expect(b.y + b.h, where).toBeLessThanOrEqual((face.h ?? card.h) + 0.01);
            const safe = faces[b.side].safe;
            const mid = b.x + b.w / 2;
            expect(mid - b.est / 2, where).toBeGreaterThanOrEqual(safe.x - 0.01);
            expect(mid + b.est / 2, where).toBeLessThanOrEqual(safe.x + safe.w + 0.01);
            expect(b.size, where).toBeGreaterThanOrEqual(2.47);
          }
          // the long names are printed, not dropped
          if (shortToo && NAMED.includes(kind) && opts.caption !== false) expect(boxes.some((b) => /Wicaksono|WICAKSONO/.test(b.text)), `${lang} ${JSON.stringify(opts)}`).toBe(true);
        }
      }
    }
  });

  it("renders the same twice (no hidden state)", () => {
    const a = render(piece, sampleProject({ lang: "id" }), { layout: "photo-top" });
    const b = render(piece, sampleProject({ lang: "id" }), { layout: "photo-top" });
    expect(allSvg(a)).toBe(allSvg(b));
  });
});

describe("religious lines", () => {
  const inv = byKind("invitation");
  it("prints the salam, InsyaAllah and wassalam on the invitation only with islamic on", () => {
    const on = allSvg(render(inv, sampleProject({ lang: "id", islamic: true })));
    expect(on).toContain("Assalamu");
    expect(on).toContain("InsyaAllah");
    expect(on).toContain("Wassalamu");
    expect(on).not.toContain("Bismillah");
    const both = allSvg(render(inv, sampleProject({ lang: "id", islamic: true, bismillah: true })));
    expect(both).toContain("Bismillahirrahmanirrahim");
    const off = allSvg(render(inv, sampleProject({ lang: "id" })));
    expect(off).toContain("Dengan penuh sukacita");
  });
  it("uses the Islamic blessing on thank-you cards and favor tags only with islamic on", () => {
    expect(allSvg(render(byKind("thank-you"), sampleProject({ lang: "en", islamic: true })))).toContain("Allah");
    expect(allSvg(render(byKind("favor-tags"), sampleProject({ lang: "id", islamic: true })))).toContain("Jazakumullahu");
    expect(allSvg(render(byKind("favor-tags"), sampleProject({ lang: "id" })))).toContain("atas doa");
  });
});

describe("the invitation's content", () => {
  const inv = byKind("invitation");
  it("prints the parents, both events and the families", () => {
    const out = allSvg(render(inv, sampleProject({ lang: "id" })));
    expect(out).toContain("Putri Sulung dari Bapak Samsi (Anci Bengkel) &amp; Ibu Rusinah");
    expect(out).toContain("AKAD NIKAH");
    expect(out).toContain("RESEPSI");
    expect(out).toContain("Pukul 08.00 - Selesai");
    expect(out).toContain("TURUT MENGUNDANG");
    expect(out).toContain("Bapak Syahran dan Ibu Fatimah");
  });
  it("prints English relations and times", () => {
    const out = allSvg(render(inv, sampleProject({ lang: "en" })));
    expect(out).toContain("Eldest daughter of Mr. Samsi (Anci Bengkel) &amp; Mrs. Rusinah");
    expect(out).toContain("Youngest son of Mr. Priyo Gunawan");
    expect(out).toContain("From 8:00 AM");
    expect(out).toContain("Sunday, 17 January 2027");
  });
  it("prints no parents line, no families heading and no empty event rows when they are missing", () => {
    const p = sampleProject({ lang: "id", resepsiOnly: true, project: { couple: { bride: { father: "", mother: "" }, groom: { father: "", mother: "" } } } });
    p.families = [];
    const out = allSvg(render(inv, p));
    expect(out).not.toMatch(/Putri dari|Putra dari|Sulung|Bungsu/);
    expect(out).not.toMatch(/turut mengundang/i);
    expect(out).toContain("RESEPSI");
    const en = sampleProject({ lang: "en", project: { couple: { bride: { father: "", mother: "" } } } });
    en.families = [];
    const enOut = allSvg(render(inv, en));
    expect(enOut).not.toMatch(/Daughter of|Eldest daughter/);
    expect(enOut).toContain("Youngest son of");
    expect(enOut).not.toContain("Together with our families</text>");
  });
  it("prints each date and place in its column when the events differ", () => {
    const p = sampleProject({ lang: "en" });
    p.events[0] = { ...p.events[0], date: "2027-01-16", venue: "Masjid Raya" };
    const out = allSvg(render(inv, p));
    expect(out).toContain("Saturday, 16 January 2027");
    expect(out).toContain("Sunday, 17 January 2027");
    expect(out).toContain("Masjid Raya");
  });
  it("lays out two cards on F4 with crop marks in the margin", () => {
    const out = render(inv, sampleProject({ lang: "id" }), {}, "f4-landscape");
    expect(out.pages.map((p) => [p.w, p.h])).toEqual([[330, 215], [330, 215]]);
    expect(out.pages[0].svg).toContain('transform="translate(17 2.5)"');
    expect(out.pages[1].duplex).toBe("short");
  });
});

describe("photo slots", () => {
  const photoPieces = [["invitation", { layout: "photo-top" }], ["invitation", { layout: "photo-full" }], ["save-the-date", {}], ["thank-you", {}]];
  it.each(photoPieces)("%s %o: a placeholder with no photos, the photo when one is chosen", (kind, opts) => {
    const piece = byKind(kind);
    const none = render(piece, sampleProject({ lang: "id" }), opts);
    expect(allSvg(none)).toContain('data-photo="placeholder"');
    expect(allSvg(none)).not.toContain("<image");
    const p = sampleProject({ lang: "id", project: { photos: ["x.jpg"] } });
    const one = render(piece, p, { ...opts, photo: "x.jpg" });
    expect(allSvg(one)).toContain('<image href="/files/x/photos/x.jpg"');
    expect(allSvg(one)).not.toContain('data-photo="placeholder"');
  });
  it("defaults to the first pre-wedding photo", () => {
    const p = sampleProject({ lang: "id", project: { photos: ["venue.jpg", "pre.jpg"], photoMeta: { "venue.jpg": { role: "other" }, "pre.jpg": { role: "prewedding" } } } });
    expect(allSvg(render(byKind("save-the-date"), p))).toContain('<image href="/files/x/photos/pre.jpg"');
    const noMeta = sampleProject({ lang: "id", project: { photos: ["a.jpg", "b.jpg"] } });
    expect(allSvg(render(byKind("thank-you"), noMeta))).toContain('<image href="/files/x/photos/a.jpg"');
    const onlyOther = sampleProject({ lang: "id", project: { photos: ["venue.jpg"], photoMeta: { "venue.jpg": { role: "other" } } } });
    expect(allSvg(render(byKind("thank-you"), onlyOther))).toContain('data-photo="placeholder"');
  });
  it("prints no photo and no placeholder for No photo", () => {
    const p = sampleProject({ lang: "id", project: { photos: ["x.jpg"] } });
    for (const kind of ["save-the-date", "thank-you"]) {
      const svg = allSvg(render(byKind(kind), p, { photo: "none" }));
      expect(svg).not.toContain("<image");
      expect(svg).not.toContain("data-photo");
    }
    const inv = allSvg(render(byKind("invitation"), p, { layout: "photo-top", photo: "none" }));
    expect(inv).not.toContain("data-photo");
  });
  it("warns when the chosen photo is no longer one of the couple's photos", () => {
    const p = sampleProject({ lang: "id", project: { photos: ["x.jpg"] } });
    const out = render(byKind("save-the-date"), p, { photo: "gone.jpg" });
    expect(allSvg(out)).toContain('data-photo="placeholder"');
    expect(out.warnings.join(" ")).toContain("gone.jpg");
  });
  it("photoSlot and choosePhoto work on their own", () => {
    expect(choosePhoto({ photos: [] }, "")).toEqual({ file: "", state: "placeholder" });
    expect(choosePhoto({ photos: ["a.jpg"] }, "none")).toEqual({ file: "", state: "none" });
    const warnings = [];
    const slot = photoSlot({ project: { photos: ["a b.jpg"] }, options: { photo: "a b.jpg" }, assetUrl: asset, art: withArtDefaults(sunflowerArt), paint: { ...toneFor(sunflowerTokens, "ivory"), shape: () => "" }, warnings }, { x: 10, y: 10, w: 40, h: 50 });
    expect(slot.state).toBe("photo");
    expect(slot.svg).toContain('<image href="/files/x/photos/a%20b.jpg" x="10" y="10" width="40" height="50" preserveAspectRatio="xMidYMid slice"/>');
    expect(warnings).toEqual([]);
  });
});

describe("table numbers", () => {
  const piece = byKind("table-numbers");
  it("makes 4 sheets for 14 tables, numbered 1 to 14", () => {
    const out = render(piece, sampleProject({ lang: "id" }), { count: 14 });
    expect(out.pages).toHaveLength(4);
    expect(out.pages.map((p) => p.label)).toEqual(["Tables 1 to 4", "Tables 5 to 8", "Tables 9 to 12", "Tables 13 to 14"]);
    const svg = allSvg(out);
    for (let n = 1; n <= 14; n++) expect(svg).toMatch(new RegExp(`data-maxw="[\\d.]+">${n}</text>`));
    expect(svg).toContain(">MEJA</text>");
  });
});

describe("menu", () => {
  const piece = byKind("menu");
  it("prints the courses and warns while the sample menu is still in place", () => {
    const out = render(piece, sampleProject({ lang: "en" }));
    expect(allSvg(out)).toContain("Crab and asparagus soup");
    expect(out.warnings.join(" ")).toMatch(/sample menu/);
    const own = sampleProject({ lang: "en", project: { texts: { "core.menu": [["Starter", "Soto Banjar, lontong"]] } } });
    const mine = render(piece, own);
    expect(allSvg(mine)).toContain("Soto Banjar");
    expect(allSvg(mine)).toContain("Lontong"); // one dish a line, each with a capital
    expect(allSvg(mine)).not.toContain("Crab");
    expect(mine.warnings.join(" ")).not.toMatch(/sample menu/);
  });
});

describe("favor tags", () => {
  it("print a hole mark on both sides", () => {
    const out = render(byKind("favor-tags"), sampleProject({ lang: "id" }));
    for (const page of out.pages) expect((page.svg.match(/class="hole-mark"/g) || []).length).toBe(12);
  });
});

describe("tokens and stocks", () => {
  it("prints a dark stock in the stock's own colours", () => {
    const t = toneFor(sunflowerTokens, "mahogany");
    expect(t).toMatchObject({ paper: "#542B2B", ink: "#F5EFE3", dark: true });
    const out = allSvg(render(byKind("thank-you"), sampleProject({ lang: "id" }), { stock: "mahogany" }));
    expect(out).toContain('fill="#542B2B"');
    expect(out).toContain('fill="#F5EFE3"');
  });
  it("swaps ink and paper for a dark stock without its own ink", () => {
    const tk = { ...sunflowerTokens, stocks: [{ id: "navy", label: "Navy", color: "#14213D" }] };
    expect(toneFor(tk, "navy")).toMatchObject({ paper: "#14213D", ink: "#FFFFFF", dark: true });
  });
  it("draws every card shape as a closed path", () => {
    for (const card of CARD_SHAPES) expect(shapePath(card, 5, 5, 90, 130)).toMatch(/^M[\d.]+ [\d.]+.*Z$/);
  });
});

describe("fitText", () => {
  it("keeps the size when the text fits and shrinks it when it doesn't", () => {
    expect(fitText("Putri", 60, { size: 10, font: "display" })).toBe(10);
    const s = fitText(LONG_VENUE, 60, { size: 5, font: "serif", min: 1 });
    expect(s).toBeLessThan(5);
    expect(textWidth(LONG_VENUE, { size: s, font: "serif" })).toBeLessThanOrEqual(60);
    expect(fitText(LONG_VENUE, 20, { size: 5, font: "serif" })).toBe(2.5);
    expect(fitText(LONG_VENUE, 20, { size: 5, font: "serif", force: true })).toBeLessThan(2.5);
  });
  it("wraps a long line before shrinking it far", () => {
    const f = fitLines(LONG_VENUE, 90, { size: 4.2, font: "serif", maxLines: 2 });
    expect(f.lines).toHaveLength(2);
    expect(f.size).toBeGreaterThan(3.5);
    for (const l of f.lines) expect(textWidth(l, { size: f.size, font: "serif" })).toBeLessThanOrEqual(90);
  });
});

describe("line breaking", () => {
  it("never starts a line with a separator and drops a dot left at a line end", () => {
    const t = "Hidangan resepsi · 17 Januari 2027";
    for (const w of [20, 30, 40, 50]) {
      const lines = wrap(t, w, { size: 3, font: "sans", caps: true });
      for (const l of lines) expect(l).not.toMatch(/^[·|]|[·|]$/);
    }
    expect(balance(t, 2)).toEqual(["Hidangan resepsi", "17 Januari 2027"]);
    expect(balance("Pukul 08.00 - Selesai", 2)[1]).not.toMatch(/^-/);
  });
  it("balances a block so its longest line is as short as it can be", () => {
    const t = "Kami akan melangsungkan pernikahan. Mohon luangkan waktu untuk berbahagia bersama kami.";
    const lines = balance(t, 3);
    expect(lines).toHaveLength(3);
    expect(lines.join(" ")).toBe(t);
    const longest = Math.max(...lines.map((l) => l.length));
    expect(longest).toBeLessThanOrEqual(32); // a greedy split gives 36
  });
});

describe("numbers", () => {
  it("print lining figures for table numbers and the save-the-date calendar", () => {
    const tn = allSvg(render(byKind("table-numbers"), sampleProject({ lang: "id" })));
    expect(tn).toMatch(/font-variant-numeric:lining-nums/);
    const std = allSvg(render(byKind("save-the-date"), sampleProject({ lang: "id" })));
    expect(std).toMatch(/font-variant-numeric:lining-nums tabular-nums/);
  });
});

describe("texture and emblem (optional tokens)", () => {
  // an art module that marks where its pattern and motif are drawn
  const marked = {
    ...sunflowerArt,
    pattern: (x, y, w, h, op) => `<g data-tex="${op}" data-at="${x} ${y} ${w} ${h}"/>`,
    motif: (cx, cy, size) => `<g data-motif="${size}"/>`,
  };
  const textured = { ...sunflowerTokens, texture: { backs: 0.1, banner: 0.07 }, emblem: 24 };
  const make = (tk) => makeCorePieces("tx", tk, marked);
  const draw = (list, kind, opts = {}) => render(list.find((p) => p.kind === kind), sampleProject({ lang: "id" }), opts);

  it("draws the pattern inside the frame on the backs of the invitation, save the date and thank-you", () => {
    const list = make(textured);
    for (const kind of ["invitation", "save-the-date", "thank-you"]) {
      const out = draw(list, kind, { photo: "none" });
      expect(out.pages[0].svg, `${kind} front`).not.toContain('data-tex="0.1"');
      expect(out.pages[1].svg, `${kind} back`).toContain('data-tex="0.1"');
      expect(out.pages[1].svg, `${kind} back`).toMatch(/<clipPath id="tx-tex-[a-z0-9]+">/);
    }
    // inside the frame: the invitation's frame is 8 mm in from the trim
    expect(draw(list, "invitation").pages[1].svg).toContain('data-at="8 8 132 194"');
  });

  it("draws the pattern on the welcome banner, with or without a photo", () => {
    const list = make(textured);
    expect(draw(list, "welcome-banner").pages[0].svg).toContain('data-tex="0.07"');
    expect(draw(list, "welcome-banner", { photo: "" }).pages[0].svg).toContain('data-tex="0.07"');
    // a landscape banner lays the photo beside the text: the pattern is drawn there too
    const wide = { ...sampleProject({ lang: "id" }), photos: ["prewed.jpg"], photoMeta: { "prewed.jpg": { role: "prewedding" } } };
    const landscape = render(list.find((p) => p.kind === "welcome-banner"), wide, { photo: "", widthCm: 200, heightCm: 80 });
    expect(landscape.pages[0].svg).toContain("prewed.jpg");
    expect(landscape.pages[0].svg).toContain('data-tex="0.07"');
  });

  it("draws the motif above the names on the classic invitation front and the banner without a photo", () => {
    const list = make(textured);
    expect(draw(list, "invitation").pages[0].svg).toContain('data-motif="24"');
    expect(draw(list, "invitation", { layout: "photo-top" }).pages[0].svg).not.toContain('data-motif="24"');
    expect(draw(list, "welcome-banner").pages[0].svg).toContain('data-motif="19.2"');
  });

  it("changes nothing for a theme without them", () => {
    const list = make(sunflowerTokens);
    for (const kind of ["invitation", "save-the-date", "thank-you", "welcome-banner"]) {
      const svg = allSvg(draw(list, kind, { photo: "none" }));
      expect(svg, kind).not.toContain("data-tex");
      expect(svg, kind).not.toContain('data-motif="24"');
    }
  });

  it("refuses a texture outside 0 to 1 and an emblem that isn't a size", () => {
    expect(checkTokens(textured)).toEqual([]);
    expect(checkTokens({ ...sunflowerTokens, texture: { backs: 2 } })).toEqual(["texture.backs must be an opacity from 0 to 1"]);
    expect(checkTokens({ ...sunflowerTokens, emblem: "big" })).toEqual(["emblem must be a size in mm from 0 to 60"]);
  });

  it("refuses a texture key other than backs and banner (a typo would do nothing)", () => {
    expect(checkTokens({ ...sunflowerTokens, texture: { back: 0.1 } })).toEqual(["texture.back is not a texture: use backs or banner"]);
    expect(checkTokens({ ...sunflowerTokens, texture: { backs: 0.1, banner: 0.05 } })).toEqual([]);
  });
});

describe("label colour (optional token)", () => {
  // the fills of every <text> whose content contains `word` (a sheet holds several cards)
  const fills = (svg, word) => [...svg.matchAll(/<text [^>]*fill="(#[0-9A-Fa-f]+)"[^>]*>([^<]*)</g)].filter((m) => m[2].includes(word)).map((m) => m[1]);
  const LABEL = "#123456";
  // Sunflower without its ivory stock's own deeper honey: a theme with no label colour at all
  const bare = {
    ...sunflowerTokens,
    stocks: sunflowerTokens.stocks.map((st) => {
      const rest = { ...st };
      delete rest.labelColor;
      delete rest.scriptColor;
      return rest;
    }),
  };
  const withLabel = { ...bare, palette: { ...bare.palette, label: LABEL } };
  const draw = (tk, kind, opts = {}) => render(makeCorePieces("lb", tk, sunflowerArt).find((p) => p.kind === kind), sampleProject({ lang: "id" }), opts);

  it("colours the small accent labels with palette.label when it is set", () => {
    const inv = draw(withLabel, "invitation", { photo: "none" });
    expect(new Set(fills(inv.pages[1].svg, "AKAD NIKAH"))).toEqual(new Set([LABEL]));
    expect(new Set(fills(inv.pages[1].svg, "RESEPSI"))).toEqual(new Set([LABEL]));
    const menu = allSvg(draw(withLabel, "menu"));
    expect(fills(menu, "PEMBUKA").length).toBeGreaterThan(0);
    expect(new Set(fills(menu, "PEMBUKA"))).toEqual(new Set([LABEL]));
    const bro = allSvg(draw(withLabel, "brochure"));
    expect(new Set(fills(bro, "AKAD NIKAH"))).toEqual(new Set([LABEL]));
    expect(new Set(fills(bro, "SAINT-EXUP"))).toEqual(new Set([LABEL]));
    // Sunflower's honey accent is under 3:1 on its white stock, so with a label set the script line
    // "dengan" takes it too (the script colour); the ampersand stays on accent
    expect(new Set(fills(inv.pages[1].svg, "dengan"))).toEqual(new Set([LABEL]));
  });

  it("takes a stock's own labelColor first", () => {
    const tk = { ...withLabel, stocks: withLabel.stocks.map((st, i) => (i === 0 ? { ...st, labelColor: "#654321" } : st)) };
    expect(toneFor(tk, tk.stocks[0].id).label).toBe("#654321");
    expect(new Set(fills(draw(tk, "invitation", { photo: "none" }).pages[1].svg, "AKAD NIKAH"))).toEqual(new Set(["#654321"]));
  });

  it("falls back to the stock's accent when no label is set", () => {
    for (const st of bare.stocks) expect(toneFor(bare, st.id).label).toBe(toneFor(bare, st.id).accent);
    const svg = draw(bare, "invitation", { photo: "none" }).pages[1].svg;
    expect(new Set(fills(svg, "AKAD NIKAH"))).toEqual(new Set([bare.palette.accent]));
    // a stock dark where the palette is light ignores the palette's (light-paper) label
    const dark = withLabel.stocks.find((st) => toneFor(withLabel, st.id).dark);
    if (dark) expect(toneFor(withLabel, dark.id).label).toBe(toneFor(withLabel, dark.id).accent);
  });

  it("refuses a label that isn't a hex colour", () => {
    expect(checkTokens({ ...sunflowerTokens, palette: { ...sunflowerTokens.palette, label: "sage" } })).toContain("palette.label must be a hex colour");
    const bad = { ...sunflowerTokens, stocks: [{ ...sunflowerTokens.stocks[0], labelColor: "sage" }] };
    expect(checkTokens(bad)).toContain(`stock ${sunflowerTokens.stocks[0].id} labelColor must be a hex colour`);
  });
});

describe("short lines: wrap rather than shrink", () => {
  const o = { font: "serif", maxLines: 2 };
  const at = (t, s) => textWidth(t, { ...o, size: s });
  const P = "Putri Sulung dari Bapak Samsi & Ibu Rusinah";
  it("keeps body text on one line down to 95 % of its size", () => {
    const f = fitLines(P, at(P, 3.6 * 0.96), { ...o, size: 3.6 });
    expect(f.lines).toEqual([P]);
    expect(f.size).toBeGreaterThan(3.6 * 0.95);
  });
  it("wraps it below that when two lines print larger", () => {
    // at 90 % it used to stay on one line (the floor was 86 %)
    const f = fitLines(P, at(P, 3.6 * 0.9), { ...o, size: 3.6 });
    expect(f.lines).toHaveLength(2);
    expect(f.size).toBe(3.6);
  });
  it("stays on one line when wrapping would print it smaller still", () => {
    // a short word, then one so long it needs nearly the whole width alone: at 94 %, wrapped
    // lines fit only at the step below 95 %, smaller than the one line
    const T = "i " + "n".repeat(200);
    const one = 3.6 * 0.94;
    const f = fitLines(T, at(T, one), { ...o, size: 3.6 });
    expect(f.lines).toEqual([T]);
    expect(f.size).toBeGreaterThan(3.6 * 0.93);
    const g = fitLines(T, at(T, 3.6 * 0.72), { ...o, size: 3.6, title: true });
    expect(g.lines).toEqual([T]);
    expect(g.size).toBeGreaterThan(3.6 * 0.71);
  });
});

describe("titles: one line first", () => {
  const T = "Selamat Datang";
  // the width the title needs at size s
  const at = (s) => textWidth(T, { size: s, font: "script" });
  const o = { font: "script", maxLines: 2 };
  it("shrinks a title down to 75 % of its size to keep it on one line", () => {
    const f = fitLines(T, at(12 * 0.8), { ...o, size: 12, title: true });
    expect(f.lines).toEqual([T]);
    expect(f.size).toBeCloseTo(9.6, 1);
    expect(fitLines(T, at(12 * 0.76), { ...o, size: 12, title: true }).lines).toEqual([T]);
    // body text keeps its own rule: at 80 % it wraps
    expect(fitLines(T, at(12 * 0.8), { ...o, size: 12 }).lines).toHaveLength(2);
  });
  it("wraps a title that would need less than 75 %", () => {
    const f = fitLines(T, at(12 * 0.72), { ...o, size: 12, title: true });
    expect(f.lines).toEqual(["Selamat", "Datang"]);
    expect(f.size).toBeGreaterThan(12 * 0.72);
  });
  it("never shrinks a title under 7 pt to keep it on one line", () => {
    // 77 % of 3.2 mm is 2.46 mm, under 7 pt (2.5 mm): it wraps instead
    expect(fitLines(T, at(3.2 * 0.77), { ...o, size: 3.2, title: true }).lines).toHaveLength(2);
    expect(fitLines(T, at(3.2 * 0.8), { ...o, size: 3.2, title: true }).lines).toEqual([T]);
  });
  it("applies to the title role and any role or row marked as a heading", () => {
    expect(styleOf(sunflowerTokens, "title").heading).toBe(true);
    expect(styleOf(sunflowerTokens, "body").heading).toBeFalsy();
    const titleTk = { ...sunflowerTokens, type: { ...sunflowerTokens.type, kicker: { heading: true } } };
    expect(styleOf(titleTk, "kicker").heading).toBe(true);
  });
  it("puts Boho's banner, wish-card and brochure titles on one line (they wrapped at 86 %)", async () => {
    const boho = await import("@/themes/boho/core-art.js");
    const list = makeCorePieces("boho", boho.tokens, boho.default);
    const draw = (kind, opts = {}) => render(list.find((p) => p.kind === kind), sampleProject({ lang: "id" }), opts);
    const lines = (out, re) => out.layout.boxes.filter((b) => re.test(b.text)).map((b) => b.text);
    expect(lines(draw("welcome-banner"), /Selamat|Datang/)).toEqual(["Selamat Datang"]);
    expect(lines(draw("wish-cards", { sheets: 1 }), /Titip|Ucapan & Doa$/).slice(0, 1)).toEqual(["Titip Ucapan & Doa"]);
    expect(lines(draw("brochure"), /Susunan|Acara$/).slice(0, 1)).toEqual(["Susunan Acara"]);
  });
});

describe("script colour (contrast-safe)", () => {
  const WHITE = { id: "white", label: "White card", color: "#FFFFFF" };
  const pale = (palette = {}, stock = {}) => ({
    ...sunflowerTokens,
    palette: { ...sunflowerTokens.palette, accent: "#8FA58C", ...palette },
    stocks: [{ ...WHITE, ...stock }, { id: "navy", label: "Navy card", color: "#14213D", ink: "#F6F0E1", accent: "#C9A54C" }],
  });
  it("1. takes the stock's scriptColor first", () => {
    expect(toneFor(pale({ script: "#222222", label: "#333333" }, { scriptColor: "#111111", labelColor: "#444444" }), "white").script).toBe("#111111");
  });
  it("2. then palette.script (not on a stock that flips the paper's tone)", () => {
    const tk = pale({ script: "#222222", label: "#333333" }, { labelColor: "#444444" });
    expect(toneFor(tk, "white").script).toBe("#222222");
    expect(toneFor(tk, "navy").script).toBe("#C9A54C");
  });
  it("3. then the label colour when the accent is under 3:1 on that stock", () => {
    expect(contrast("#8FA58C", "#FFFFFF")).toBeLessThan(3);
    expect(toneFor(pale({ label: "#333333" }, { labelColor: "#444444" }), "white").script).toBe("#444444");
    expect(toneFor(pale({ label: "#333333" }), "white").script).toBe("#333333");
  });
  it("4. else the accent: a dark enough accent, or no label colour to take", () => {
    const deep = pale({ accent: "#8A5A2B", label: "#333333" });
    expect(contrast("#8A5A2B", "#FFFFFF")).toBeGreaterThanOrEqual(3);
    expect(toneFor(deep, "white").script).toBe("#8A5A2B");
    expect(toneFor(pale(), "white").script).toBe("#8FA58C");
    // the navy stock's gold accent is well over 3:1
    expect(toneFor(pale({ label: "#333333" }), "navy").script).toBe("#C9A54C");
  });
  it("leaves Kawung and Sunflower's darker stocks on their accent, script lines and titles alike", async () => {
    const kawung = (await import("@/themes/kawung/core-art.js")).tokens;
    for (const tk of [sunflowerTokens, kawung]) {
      for (const st of tk.stocks) {
        const t = toneFor(tk, st.id);
        // Sunflower's honey is 2.25:1 on its ivory stock: that stock prints its labels, script
        // lines and titles in its own deeper honey instead
        const own = st.scriptColor || t.accent;
        expect(t.script, st.id).toBe(own);
        expect(t.heading, st.id).toBe(st.labelColor || t.accent);
      }
    }
    expect(sunflowerTokens.stocks.filter((st) => st.scriptColor).map((st) => st.id)).toEqual(["ivory"]);
  });
  it("prints the small script lines in it; large titles only switch under 3:1", () => {
    const fills = (svg, word) => [...svg.matchAll(/<text [^>]*fill="(#[0-9A-Fa-f]+)"[^>]*>([^<]*)</g)].filter((m) => m[2].includes(word)).map((m) => m[1]);
    const tk = pale({ script: "#2A2A2A" });
    const list = makeCorePieces("sc", tk, sunflowerArt);
    const draw = (kind, opts = {}) => render(list.find((p) => p.kind === kind), sampleProject({ lang: "id", islamic: true, bismillah: true }), { stock: "white", ...opts });
    const inv = draw("invitation", { photo: "none" });
    expect(new Set(fills(inv.pages[1].svg, "dengan"))).toEqual(new Set(["#2A2A2A"]));
    expect(fills(inv.pages[1].svg, "Bismillah").length + fills(inv.pages[1].svg, "بِسْمِ").length).toBeGreaterThan(0);
    for (const f of [...fills(inv.pages[1].svg, "Bismillah"), ...fills(inv.pages[1].svg, "بِسْمِ")]) expect(f).toBe("#2A2A2A");
    expect(new Set(fills(allSvg(draw("thank-you")), "Dengan penuh cinta"))).toEqual(new Set(["#2A2A2A"]));
    expect(new Set(fills(allSvg(draw("save-the-date")), "Undangan resmi"))).toEqual(new Set(["#2A2A2A"]));
    // the "Menu" title keeps the accent: palette.script is for script lines, titles follow only the 3:1 rule
    expect(new Set(fills(allSvg(draw("menu")), "Menu"))).toEqual(new Set(["#8FA58C"]));
    // the brochure, favor tag and guest book script lines
    const bro = allSvg(draw("brochure"));
    for (const line of ["Dengan penuh cinta", "Bismillahirrahmanirrahim", "Sampai jumpa di sana"]) expect(new Set(fills(bro, line)), line).toEqual(new Set(["#2A2A2A"]));
    expect(new Set(fills(allSvg(draw("favor-tags")), "Dengan penuh cinta"))).toEqual(new Set(["#2A2A2A"]));
    expect(new Set(fills(allSvg(draw("guest-book", { pages: 2 })), "Dengan penuh cinta"))).toEqual(new Set(["#2A2A2A"]));
    const labelled = makeCorePieces("sc2", pale({ label: "#333333" }), sunflowerArt);
    const menu = render(labelled.find((p) => p.kind === "menu"), sampleProject({ lang: "id" }), { stock: "white" });
    expect(new Set(fills(allSvg(menu), "Menu"))).toEqual(new Set(["#333333"]));
  });
  it("refuses a script colour that isn't a hex colour", () => {
    expect(checkTokens({ ...sunflowerTokens, palette: { ...sunflowerTokens.palette, script: "rose" } })).toContain("palette.script must be a hex colour");
    const bad = { ...sunflowerTokens, stocks: [{ ...sunflowerTokens.stocks[0], scriptColor: "rose" }] };
    expect(checkTokens(bad)).toContain(`stock ${sunflowerTokens.stocks[0].id} scriptColor must be a hex colour`);
  });
});

describe("fonts.title and per-role metrics", () => {
  it("accepts fonts.title, which defaults to fonts.script", () => {
    expect(checkTokens({ ...sunflowerTokens, fonts: { ...sunflowerTokens.fonts, title: "Sacramento, cursive" } })).toEqual([]);
    expect(checkTokens({ ...sunflowerTokens, fonts: { ...sunflowerTokens.fonts, title: " " } })).toContain("fonts.title must be a CSS font-family");
    expect(fontOf(sunflowerTokens, "title")).toBe(sunflowerTokens.fonts.script);
    expect(fontOf({ fonts: { ...sunflowerTokens.fonts, title: "Sacramento, cursive" } }, "title")).toBe("Sacramento, cursive");
    expect(styleOf(sunflowerTokens, "title").font).toBe("title");
  });
  it("estimates the title role from the script metrics unless metrics.title is set", () => {
    expect(emOf("title")).toBe(EM.script.em);
    expect(emOf("title", true, { script: { caps: 0.8 } })).toBe(0.8);
    expect(emOf("title", false, { script: { em: 0.5 }, title: { em: 0.66 } })).toBe(0.66);
    expect(emOf("title", true, { script: { caps: 0.8 }, title: { em: 0.66 } })).toBe(0.8);
    expect(emOf("script", false, { title: { em: 0.66 } })).toBe(EM.script.em);
  });
  it("prints titles in fonts.title and script lines in fonts.script", () => {
    const tk = { ...sunflowerTokens, fonts: { ...sunflowerTokens.fonts, title: "Title Face, cursive" } };
    const out = allSvg(render(makeCorePieces("ft", tk, sunflowerArt).find((p) => p.kind === "thank-you"), sampleProject({ lang: "id" })));
    expect(out).toMatch(/font-family="Title Face, cursive"[^>]*>Terima Kasih</);
    expect(out).toMatch(/font-family="Dancing Script, cursive"[^>]*>Dengan penuh cinta/);
  });
});

describe("per-glyph widths (optional metrics.<role>.glyphs)", () => {
  const metrics = { script: { em: 0.5, glyphs: { M: 0.96, m: 0.87 } } };
  it("estimates mixed-case text from the glyph widths it lists, the role's em for the rest", () => {
    expect(textWidth("Menu", { size: 10, font: "script", metrics })).toBeCloseTo((0.96 + 3 * 0.5) * 10, 6);
    // the title role inherits the script's glyphs, as it inherits its em
    expect(textWidth("Menu", { size: 10, font: "title", metrics })).toBeCloseTo(24.6, 6);
    expect(textWidth("Menu", { size: 10, font: "title", metrics: { ...metrics, title: { em: 0.6 } } })).toBeCloseTo((0.96 + 3 * 0.6) * 10, 6);
  });
  it("estimates capitals text from the glyphs too, the role's caps em for the rest", () => {
    expect(textWidth("MENU", { size: 10, font: "script", caps: true, metrics })).toBeCloseTo((0.96 + 3 * EM.script.caps) * 10, 6);
    expect(textWidth("ENU", { size: 10, font: "script", caps: true, metrics })).toBeCloseTo(3 * EM.script.caps * 10, 6);
  });
  it("leaves roles without glyphs to the plain estimate", () => {
    expect(textWidth("Menu", { size: 10, font: "serif", metrics })).toBeCloseTo(4 * EM.serif.em * 10, 6);
    expect(textWidth("Menu", { size: 10, font: "script" })).toBeCloseTo(4 * EM.script.em * 10, 6);
  });
  it("shrinks a line to fit by the same estimate", () => {
    // 4 x 0.5 em would fit 22 mm at 10 mm; the wide M makes it 24.6 mm, so it shrinks
    const size = fitText("Menu", 22, { size: 10, font: "script", metrics });
    expect(size).toBeLessThan(10);
    expect(size).toBeGreaterThan(8.5);
    expect(textWidth("Menu", { size, font: "script", metrics })).toBeLessThanOrEqual(22);
  });
  it("is checked by checkTokens", () => {
    expect(checkTokens({ ...sunflowerTokens, metrics: { script: { glyphs: { M: 0.96 } } } })).toEqual([]);
    expect(checkTokens({ ...sunflowerTokens, metrics: { script: { glyphs: { M: "wide" } } } })).toContain("metrics.script.glyphs.M must be a width in em");
    expect(checkTokens({ ...sunflowerTokens, metrics: { script: { glyphs: { MM: 0.9 } } } })).toContain("metrics.script.glyphs keys must be single characters");
    // capitals text's own widths and the join two capitals add in mixed case
    expect(checkTokens({ ...sunflowerTokens, metrics: { script: { glyphs: { M: 0.96 }, capsGlyphs: { M: 0.9 }, capsJoin: 0.05 } } })).toEqual([]);
    expect(checkTokens({ ...sunflowerTokens, metrics: { script: { capsGlyphs: { M: "wide" } } } })).toContain("metrics.script.capsGlyphs.glyphs.M must be a width in em");
    expect(checkTokens({ ...sunflowerTokens, metrics: { script: { capsJoin: -1 } } })).toContain("metrics.script.capsJoin must be a width in em");
  });
});

describe("Sunflower core art", () => {
  it("draws its liner pattern smaller on small cards", () => {
    expect(sunflowerArt.pattern(0, 0, 50, 80, 1)).toMatch(/scale\(0\.42\)/);
    expect(sunflowerArt.pattern(0, 0, 220, 160, 1)).not.toMatch(/scale/);
  });
});

describe("core texts", () => {
  it("has the same keys in Indonesian and English, and a Plain twin for every Islamic line", () => {
    expect(Object.keys(coreTexts.id).sort()).toEqual(Object.keys(coreTexts.en).sort());
    for (const k of ["core.opening", "core.message", "core.when", "core.closing", "core.stdMessage", "core.blessing", "core.favorSub"]) {
      expect(coreTexts.id).toHaveProperty([k + "Plain"]);
    }
    for (const [k, v] of Object.entries(coreTexts.id)) if (k.endsWith("Plain")) expect(JSON.stringify(v), k).not.toMatch(/Allah|InsyaAllah|Assalamu/);
    for (const [k, v] of Object.entries(coreTexts.en)) if (k.endsWith("Plain")) expect(JSON.stringify(v), k).not.toMatch(/Allah|InsyaAllah|Assalamu/);
  });
  it("addresses guests as Bapak/Ibu/Saudara/i, never Anda, in Indonesian", () => {
    for (const [k, v] of Object.entries(coreTexts.id)) expect(JSON.stringify(v), k).not.toMatch(/\bAnda\b/);
    expect(coreTexts.id["core.brochureNote"]).toBe("Kehadiran dan restu Bapak/Ibu/Saudara/i adalah hadiah terindah bagi kami.");
  });
  it("lets the theme's own wording win over the core defaults", () => {
    const t = withCoreTexts({ en: { "core.thanks": "Thanks a bunch" }, id: {} });
    expect(t.en["core.thanks"]).toBe("Thanks a bunch");
    expect(t.id["core.thanks"]).toBe("Terima Kasih");
  });
  it("turns common Indonesian relations into English", () => {
    expect(relationEn("Putri Sulung")).toBe("Eldest daughter");
    expect(relationEn("Putra Bungsu dari")).toBe("Youngest son");
    expect(relationEn("Putri Kedua")).toBe("Second daughter");
    expect(relationEn("Anak Kesayangan")).toBe("");
    const R = textReader({ lang: "en", texts: {}, project: {} }, {});
    expect(parentsLine({ relation: "Anak Kesayangan", father: "Budi" }, 1, R)).toBe("Son of Mr. Budi");
    expect(parentsLine({ relation: "Putri" }, 0, R)).toBe("");
  });
});

describe("brochure", () => {
  const piece = byKind("brochure");
  it("prints two A4 landscape pages, six panels, fold marks, and the inside flips on the short edge", () => {
    const out = render(piece, sampleProject({ lang: "id" }));
    expect(out.pages.map((p) => [p.w, p.h])).toEqual([[297, 210], [297, 210]]);
    expect(out.pages[0].duplex).toBeUndefined();
    expect(out.pages[1].duplex).toBe("short");
    expect(piece.bleed).toBe(true);
    for (const page of out.pages) {
      expect((page.svg.match(/data-card="/g) || []).length).toBe(3);
      expect((page.svg.match(/<g class="fold-marks">/g) || []).length).toBe(1);
      expect(page.bleedColor).toBeTruthy();
    }
    const { outside, inside } = out.layout.panels;
    // the fold-in flap is the narrow one, on both sides of the sheet, and the panels add up to A4
    expect(outside.map((p) => p.w)).toEqual([97, 100, 100]);
    expect(inside.map((p) => p.w)).toEqual([100, 100, 97]);
    for (const side of [outside, inside]) expect(side.reduce((a, p) => a + p.w, 0)).toBe(297);
  });
  it("lists both events in the rundown, or only the resepsi for a resepsi-only couple", () => {
    const both = allSvg(render(piece, sampleProject({ lang: "id" })));
    expect(both).toContain("AKAD NIKAH");
    expect(both).toContain("RESEPSI");
    const one = allSvg(render(piece, sampleProject({ lang: "id", resepsiOnly: true })));
    expect(one).not.toMatch(/akad/i);
    expect(one).toContain("RESEPSI");
  });
  it("prints the families only when there are some", () => {
    const withFam = allSvg(render(piece, sampleProject({ lang: "id" })));
    expect(withFam).toMatch(/turut mengundang/i);
    expect(withFam).toContain("Bapak Syahran dan Ibu Fatimah");
    const p = sampleProject({ lang: "id" });
    p.families = [];
    expect(allSvg(render(piece, p))).not.toMatch(/turut mengundang/i);
  });
  it("prints the map and QR from the resepsi, and leaves them out when there are none", () => {
    const p = sampleProject({ lang: "en", map: "map.png", qr: "qr.png" });
    const out = render(piece, p);
    const svg = allSvg(out);
    expect(svg).toContain('href="/files/x/photos/map.png"');
    expect(svg).toContain('href="/files/x/photos/qr.png"');
    expect(svg).toContain('data-image="map"');
    expect(svg).toContain('data-image="qr"');
    expect(out.layout.images).toEqual({ map: "map.png", qr: "qr.png" });
    const qrOnly = allSvg(render(piece, sampleProject({ lang: "en", qr: "qr.png" })));
    expect(qrOnly).toContain('data-image="qr"');
    expect(qrOnly).not.toContain('data-image="map"');
    const none = allSvg(render(piece, sampleProject({ lang: "en" })));
    expect(none).not.toContain("data-image");
    expect(none).not.toContain("<image");
  });
  it("prints the Islamic verse only with islamic on, and the couple's own programme", () => {
    expect(allSvg(render(piece, sampleProject({ lang: "id", islamic: true })))).toMatch(/Ar-Rum/i);
    expect(allSvg(render(piece, sampleProject({ lang: "id" })))).not.toMatch(/Ar-Rum/i);
    const sample = render(piece, sampleProject({ lang: "en" }));
    expect(sample.warnings.join(" ")).toMatch(/programme still shows the sample/);
    const own = render(piece, sampleProject({ lang: "en", project: { texts: { "core.programme": ["10.00 | Cake cutting", "First dance"] } } }));
    const svg = allSvg(own);
    expect(svg).toContain("Cake cutting");
    expect(svg).toContain("10.00");
    expect(svg).toContain("First dance");
    expect(own.warnings.join(" ")).not.toMatch(/programme still shows the sample/);
  });
  it("puts the chosen photo on the flap, or a monogram with No photo", () => {
    const p = sampleProject({ lang: "id", project: { photos: ["x.jpg"] } });
    expect(allSvg(render(piece, p))).toContain('<image href="/files/x/photos/x.jpg"');
    const none = allSvg(render(piece, p, { photo: "none" }));
    expect(none).not.toContain("data-photo");
  });
});

describe("guest book", () => {
  const piece = byKind("guest-book");
  it("prints a cover, the pages asked for and a back cover on A4 landscape", () => {
    for (const style of ["lined", "prompts", "signin"]) {
      const out = render(piece, sampleProject({ lang: "id" }), { style });
      expect(out.pages, style).toHaveLength(12);
      for (const page of out.pages) expect([page.w, page.h]).toEqual([297, 210]);
      expect(out.layout.style).toBe(style);
    }
    expect(render(piece, sampleProject({ lang: "id" }), { pages: 3 }).pages).toHaveLength(5);
    expect(render(piece, sampleProject({ lang: "id" }), { pages: 999 }).pages).toHaveLength(62);
  });
  it("numbers the sign-in rows on from page to page", () => {
    const out = render(piece, sampleProject({ lang: "en" }), { style: "signin", pages: 2 });
    expect(out.layout.guests).toBe(60);
    const second = out.pages[2].svg;
    expect(second).toMatch(/>31<\/text>/);
    expect(second).toMatch(/>60<\/text>/);
    expect(out.pages[1].svg).not.toMatch(/>31<\/text>/);
  });
  it("prints six prompt cards a page with the couple's names to tick", () => {
    const out = render(piece, sampleProject({ lang: "en" }), { style: "prompts", pages: 1 });
    const svg = out.pages[1].svg;
    expect((svg.match(/>From:<\/text>/g) || []).length).toBe(6);
    expect(svg).toContain(">Putri</text>");
    expect(svg).toContain(">Yoga</text>");
    expect(svg).toContain(">Both</text>");
  });
});

describe("wish cards", () => {
  const piece = byKind("wish-cards");
  it("prints four A6 cards a sheet with cut marks, after a sign for the table", () => {
    const out = render(piece, sampleProject({ lang: "id" }));
    expect(out.pages).toHaveLength(11);
    expect(out.layout.card).toEqual({ w: 148, h: 105 });
    expect(out.layout.perSheet).toBe(4);
    expect(out.layout.cards).toBe(40);
    for (const page of out.pages.slice(1)) {
      expect([page.w, page.h]).toEqual([297, 210]);
      expect((page.svg.match(/data-card="/g) || []).length).toBe(4);
      expect(page.svg).toMatch(/<g class="cut-marks"><path d="M/);
    }
    expect(render(piece, sampleProject({ lang: "id" }), { sign: false, sheets: 3 }).pages).toHaveLength(3);
  });
  it("asks the couple's own questions, and none when the question is off", () => {
    const own = allSvg(render(piece, sampleProject({ lang: "en", project: { texts: { "core.questions": ["Who sings louder?"] } } }), { sheets: 1 }));
    expect(own).toContain("Who sings louder?");
    const off = allSvg(render(piece, sampleProject({ lang: "en" }), { sheets: 1, question: false, sign: false }));
    expect(off).not.toContain("?");
    expect(off).not.toContain(">Both</text>");
  });
});

describe("welcome banner", () => {
  const piece = byKind("welcome-banner");
  it("sizes its own page: 75 x 100 cm with 5 mm bleed is 760 x 1010 mm", async () => {
    const { paperFor } = await import("./pieces/welcome-banner.js");
    expect(paperFor({ widthCm: 75, heightCm: 100, bleedMm: 5 })).toEqual({ id: "banner", w: 760, h: 1010 });
    expect(paperFor({ widthCm: 60, heightCm: 90, bleedMm: 3 })).toEqual({ id: "banner", w: 606, h: 906 });
    expect(piece.bleed).toBe("own");
    expect(piece.papers).toEqual([{ id: "banner", w: 760, h: 1010 }]);
    const out = render(piece, sampleProject({ lang: "id" }));
    expect(out.pages).toHaveLength(1);
    expect([out.pages[0].w, out.pages[0].h]).toEqual([760, 1010]);
    expect(out.pages[0].svg).toMatch(/^<svg [^>]*viewBox="0 0 760 1010" width="760mm" height="1010mm"/);
    const wide = render(piece, sampleProject({ lang: "id" }), { widthCm: 200, heightCm: 80, bleedMm: 0 });
    expect([wide.pages[0].w, wide.pages[0].h]).toEqual([2000, 800]);
  });
  it("stays light: vector only, no photo unless one is chosen", () => {
    const p = sampleProject({ lang: "id", project: { photos: ["x.jpg"] } });
    const plain = allSvg(render(piece, p));
    expect(plain).not.toContain("<image");
    expect(plain.length).toBeLessThan(200_000);
    expect(allSvg(render(piece, p, { photo: "x.jpg" }))).toContain('<image href="/files/x/photos/x.jpg"');
  });
});

describe("photo prints", () => {
  const piece = byKind("photo-prints");
  const six = sampleProject({ lang: "id", project: { photos: ["1.jpg", "2.jpg", "3.jpg", "4.jpg", "5.jpg", "6.jpg"] } });
  it("prints 6 photos as polaroids on 2 A4 sheets, 4 a sheet", () => {
    const out = render(piece, six);
    expect(out.pages).toHaveLength(2);
    expect(out.layout.card).toEqual({ w: 88, h: 107 });
    expect(out.layout.perSheet).toBe(4);
    expect(out.pages.map((p) => [p.w, p.h])).toEqual([[210, 297], [210, 297]]);
    expect((out.pages[0].svg.match(/<image /g) || []).length).toBe(4);
    expect((out.pages[1].svg.match(/<image /g) || []).length).toBe(2);
    expect(out.pages[0].svg).toMatch(/<g class="cut-marks"><path d="M/);
  });
  it("prints framed photos two to an A4 landscape sheet", () => {
    const out = render(piece, six, { layout: "framed" });
    expect(out.pages).toHaveLength(3);
    expect(out.layout.card).toEqual({ w: 148, h: 210 });
    expect(out.pages[0]).toMatchObject({ w: 297, h: 210 });
  });
  it("prints only the photos chosen, in that order, and warns about one that is gone", () => {
    const out = render(piece, six, { photos: ["5.jpg", "gone.jpg", "2.jpg"] });
    expect(out.pages).toHaveLength(1);
    const svg = allSvg(out);
    expect(svg.indexOf("5.jpg")).toBeLessThan(svg.indexOf("2.jpg"));
    expect(svg).not.toContain("1.jpg");
    expect(out.warnings.join(" ")).toContain("gone.jpg");
  });
  it("leaves room under the script names for their descenders before the date", () => {
    const out = render(piece, six);
    const names = out.layout.boxes.find((b) => b.text.includes("&"));
    const date = out.layout.boxes.find((b) => b.y > names.y && b !== names);
    const baseline = names.y + names.h / 2 + names.size * 0.3;
    // a deep script descender (Sacramento's g) reaches 0.53 em below the baseline
    expect(date.y - baseline).toBeGreaterThanOrEqual(0.55 * names.size);
  });
  it("falls back to every pre-wedding photo when every chosen photo is gone, and says so", () => {
    const out = render(piece, six, { photos: ["gone.jpg", "lost.jpg"] });
    expect(out.pages).toHaveLength(2);
    expect(out.layout.photos).toEqual(["1.jpg", "2.jpg", "3.jpg", "4.jpg", "5.jpg", "6.jpg"]);
    const said = out.warnings.join(" ");
    expect(said).toContain("gone.jpg");
    expect(said).toContain("lost.jpg");
    expect(said).toMatch(/None of the chosen photos are left, so every pre-wedding photo is printed/);
    expect(said).not.toMatch(/No pre-wedding photos/);
  });
  it("every chosen photo gone and no pre-wedding photo left: placeholders, without claiming there are no photos", () => {
    const p = sampleProject({ lang: "id", project: { photos: ["venue.jpg"], photoMeta: { "venue.jpg": { role: "other" } } } });
    const out = render(piece, p, { photos: ["gone.jpg"] });
    expect(allSvg(out)).toContain('data-photo="placeholder"');
    const said = out.warnings.join(" ");
    expect(said).toMatch(/None of the chosen photos are left: the prints show placeholders/);
    expect(said).not.toMatch(/No pre-wedding photos/);
  });
  it("prints placeholders and a warning with no photos yet", () => {
    const out = render(piece, sampleProject({ lang: "id" }));
    expect(out.pages).toHaveLength(1);
    expect(allSvg(out)).toContain('data-photo="placeholder"');
    expect(out.warnings.join(" ")).toMatch(/No pre-wedding photos/);
  });
});

describe("tick boxes: wrap a name rather than shrink it", async () => {
  const { planTicks } = await import("./pieces/writing.js");
  const { makeFace } = await import("./layout.js");
  const face = makeFace({ tokens: sunflowerTokens, art: sunflowerArt }, { w: 150, h: 100, warnings: [] });
  const list = ["Putri Nabella Ramadhani", "Muhammad Yoga Adha Pratama Wicaksono", "Both"];
  const st = styleOf(sunflowerTokens, "small");
  const one = (sz) => list.reduce((a, s) => a + 3.2 + 1.6 + textWidth(s, { size: sz, font: st.font, caps: !!st.caps, track: st.track || 0, metrics: sunflowerTokens.metrics, italic: !!st.italic, weight: st.weight, nums: st.nums }), 0) + 6;
  it("keeps names on one line when they fit at 95 % of their size", () => {
    const p = planTicks(face, list, one(3.5 * 0.98));
    expect(p.lines).toBe(1);
    expect(p.size).toBeGreaterThan(3.5 * 0.95);
  });
  it("wraps the longest name when one line would print it smaller than that", () => {
    const w = one(3.5 * 0.8);
    const p = planTicks(face, list, w);
    expect(p.lines).toBeGreaterThan(1);
    expect(p.size).toBeGreaterThan(3.5 * 0.8);
    expect(p.split).toBeNull();
  });
  // two long names and "both" can't share one row at 7 pt even on three lines each: the last box
  // goes on a row of its own below, the names keep the width, and the row above rises by extra
  it("puts the last box on a row below when the names would print under 7 pt", async () => {
    const { tickRow } = await import("./pieces/writing.js");
    const longer = ["Putri Nabella Ramadhani Kusumawardhani", "Muhammad Yoga Adha Pratama Wicaksono", "Dua-duanya"];
    const p = planTicks(face, longer, 56);
    expect(p.small).toBe(false);
    expect(p.size).toBeGreaterThanOrEqual(MIN_SIZE);
    expect(p.split).toBe(2);
    expect(p.names[2]).toEqual(["Dua-duanya"]);
    const f = makeFace({ tokens: sunflowerTokens, art: sunflowerArt }, { w: 150, h: 100, warnings: [] });
    const svg = tickRow(f, "who", longer, 10, 56, 50, 6.4);
    expect(f.notes.join(" ")).not.toMatch(/smaller than 7 pt/);
    const ys = (re) => [...svg.matchAll(re)].map((m) => Number(m[1]));
    const both = ys(/<text x="[\d.]+" y="([\d.]+)"[^>]*>Dua-duanya</g)[0];
    const names = ys(/<text x="[\d.]+" y="([\d.]+)"[^>]*>(?:Kusumawardhani|Wicaksono)</g);
    // the names' last lines sit a row above "both", within the room the caller left (extra)
    for (const y of names) expect(y).toBeLessThan(both - p.lh);
    const top = Math.min(...ys(/<text x="[\d.]+" y="([\d.]+)"/g));
    expect(both - top).toBeLessThanOrEqual(p.extra + 0.01);
    // every box sits inside the width, left of its name
    for (const x of ys(/<rect x="([\d.]+)"/g)) expect(x).toBeGreaterThanOrEqual(10);
  });
  it("keeps one row when splitting would not print larger", () => {
    const p = planTicks(face, ["A", "B", "Both"], 40);
    expect(p.split).toBeNull();
  });
});
