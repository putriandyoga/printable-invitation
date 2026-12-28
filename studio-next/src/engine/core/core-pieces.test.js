import { describe, expect, it } from "vitest";
import { makeCorePieces, CORE_KINDS, ART_METHODS, withArtDefaults } from "./makeCorePieces.js";
import { coreTexts, withCoreTexts, relationEn, parentsLine, textReader } from "./texts.js";
import { fitText, fitLines, textWidth, balance, wrap } from "./fitText.js";
import { checkTokens, toneFor, shapePath, CARD_SHAPES } from "./tokens.js";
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
// every way a piece can lay out its cards
const VARIANTS = {
  invitation: [{}, { layout: "photo-top" }, { layout: "photo-full" }, { layout: "classic", guestLabel: true }, { layout: "photo-top", guestLabel: true }, { layout: "photo-full", guestLabel: true }],
  "save-the-date": [{}, { photo: "none" }],
  "thank-you": [{}, { photo: "none" }],
  "table-numbers": [{}, { count: 3 }],
  menu: [{}],
  "favor-tags": [{}],
};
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
  it("makes the six card pieces with ids equal to their kinds", () => {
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
    for (const k of ["table-numbers", "menu", "favor-tags"]) expect(byKind(k).options.some((o) => o.key === "photo")).toBe(false);
    const layout = byKind("invitation").options.find((o) => o.key === "layout");
    expect(layout.choices.map((c) => c.value)).toEqual(["classic", "photo-top", "photo-full"]);
    expect(byKind("table-numbers").options.find((o) => o.key === "count")).toMatchObject({ type: "number", default: 10 });
  });

  it("only: makes just the kinds asked for", () => {
    const some = makeCorePieces("sunflower", sunflowerTokens, sunflowerArt, { only: ["menu", "favor-tags", "brochure"] });
    expect(some.map((p) => p.id)).toEqual(["menu", "favor-tags"]);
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

describe.each(CORE_KINDS)("%s", (kind) => {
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
      const svg = allSvg(render(piece, p, opts));
      expect(svg).not.toMatch(/<b>|<B>/);
      expect(svg).toMatch(/&lt;b&gt;x&lt;\/b&gt;/i);
      expect(svg).toContain("A &amp; &quot;B&quot;");
      expect(svg).not.toContain('A & "B"');
    }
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
          expect(boxes.length).toBeGreaterThan(0);
          for (const b of boxes) {
            const where = `${lang} ${JSON.stringify(opts)} ${b.side} ${b.id} "${b.text}"`;
            expect(b.est, where).toBeLessThanOrEqual(b.w + 0.01);
            expect(b.x, where).toBeGreaterThanOrEqual(-0.01);
            expect(b.x + b.w, where).toBeLessThanOrEqual(card.w + 0.01);
            expect(b.y, where).toBeGreaterThanOrEqual(-0.01);
            expect(b.y + b.h, where).toBeLessThanOrEqual(card.h + 0.01);
            const safe = faces[b.side].safe;
            const mid = b.x + b.w / 2;
            expect(mid - b.est / 2, where).toBeGreaterThanOrEqual(safe.x - 0.01);
            expect(mid + b.est / 2, where).toBeLessThanOrEqual(safe.x + safe.w + 0.01);
            expect(b.size, where).toBeGreaterThanOrEqual(2.47);
          }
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
