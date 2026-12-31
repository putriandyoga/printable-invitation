// Print-quality rules of the core pieces: opt-in theme tokens (banner corners, calendar type roles,
// a stock's day colour), names on the tick rows, the brochure's venue panel, covers on arched
// frames and the white margin for home printers.
import { describe, expect, it } from "vitest";
import { makeCorePieces } from "./makeCorePieces.js";
import { withCoreTexts } from "./texts.js";
import { MIN_SIZE } from "./fitText.js";
import { checkTokens } from "./tokens.js";
import { sheetLayout, HOME_MARGIN } from "./common.js";
import { MARK_REACH } from "./layout.js";
import sunflowerArt, { tokens as sunflowerTokens } from "@/themes/sunflower/core-art.js";
import sunflowerTexts from "@/themes/sunflower/texts.js";
import { sampleProject } from "@/engine/fixtures.js";
import { resolveTexts } from "@/engine/project.js";
import { optionsWithDefaults } from "@/engine/options.js";

const texts = withCoreTexts(sunflowerTexts);
const theme = { id: "sunflower", name: "Sunflower Romance", texts };
const asset = (f) => `/files/x/photos/${encodeURIComponent(f)}`;
const make = (tokens, art = sunflowerArt, id = "t") => makeCorePieces(id, tokens, art);
const byKind = (list, k) => list.find((p) => p.kind === k);
function render(piece, project, options = {}) {
  const opts = optionsWithDefaults(piece, options);
  const paper = typeof piece.paperFor === "function" ? piece.paperFor(opts) : piece.papers.find((p) => p.id === piece.defaultPaper) || piece.papers[0];
  return piece.render({ project, texts: resolveTexts(texts, project.lang, project.texts), options: opts, paper, lang: project.lang, theme, assetUrl: asset });
}
const sunflower = make(sunflowerTokens);
const LONG_GROOM = "Muhammad Yoga Adha Pratama Wicaksono";
function longShort(lang = "en") {
  const p = sampleProject({ lang });
  p.couple.groom.short = LONG_GROOM;
  p.couple.bride.short = "Putri Nabella Ramadhani";
  return p;
}

describe("banner corners (tokens.bannerCorners)", () => {
  it("keeps the default corners when a theme sets none", () => {
    const out = render(byKind(sunflower, "welcome-banner"), sampleProject({ lang: "id" }));
    expect(out.layout.faces.front.keepOut.map((k) => [k.corner, k.w])).toEqual([["tl", 52], ["tr", 34], ["bl", 34], ["br", 52]]);
  });
  it("lets a theme size the corners of the banner without a photo", () => {
    const list = make({ ...sunflowerTokens, bannerCorners: { tl: 40, br: 38 } });
    const out = render(byKind(list, "welcome-banner"), sampleProject({ lang: "id" }));
    expect(out.layout.faces.front.keepOut.map((k) => [k.corner, k.w])).toEqual([["tl", 40], ["tr", 34], ["bl", 34], ["br", 38]]);
    // the photo layouts keep their own
    const photo = render(byKind(list, "welcome-banner"), sampleProject({ lang: "id", project: { photos: ["x.jpg"] } }), { photo: "" });
    expect(photo.layout.faces.front.keepOut.map((k) => k.w)).toEqual([40, 30]);
  });
  it("checks the sizes", () => {
    expect(checkTokens({ ...sunflowerTokens, bannerCorners: { tl: 40 } })).toEqual([]);
    expect(checkTokens({ ...sunflowerTokens, bannerCorners: { tl: -1 } }).join(" ")).toMatch(/bannerCorners\.tl/);
    expect(checkTokens({ ...sunflowerTokens, bannerCorners: { top: 20 } }).join(" ")).toMatch(/bannerCorners/);
  });
  it("prints Peony's welcome near its full size (it was squeezed to half by the corners)", async () => {
    const peony = await import("@/themes/peony/core-art.js");
    const list = makeCorePieces("peony", peony.tokens, peony.default);
    const id = render(byKind(list, "welcome-banner"), sampleProject({ lang: "id" })).layout.boxes.filter((b) => /Selamat|Datang/.test(b.text));
    // on one line at nearly 90 % of its 19 mm (a title wraps only below 75 %), in the full 120 mm
    expect(id.map((b) => [b.text, b.w])).toEqual([["Selamat Datang", 120]]);
    expect(id[0].size).toBeGreaterThan(16.5);
    const en = render(byKind(list, "welcome-banner"), sampleProject({ lang: "en" })).layout.boxes.filter((b) => /Welcome/.test(b.text));
    expect(en.map((b) => [b.text, b.size])).toEqual([["Welcome", 19]]);
  });
});

describe("names on the tick rows", () => {
  const whoText = (out, prefix) => out.layout.boxes.filter((b) => b.id.startsWith(prefix)).map((b) => b.text).join(" ");
  it("prints the couple's short names as entered, every word of them", () => {
    const out = render(byKind(sunflower, "wish-cards"), longShort(), { sheets: 1, sign: false });
    const groom = whoText(out, "who.1");
    expect(groom).toBe(LONG_GROOM);
    expect(whoText(out, "who.0")).toBe("Putri Nabella Ramadhani");
    for (const b of out.layout.boxes.filter((x) => x.id.startsWith("who."))) {
      expect(b.est, b.text).toBeLessThanOrEqual(b.w + 0.01);
      expect(b.size, b.text).toBeGreaterThanOrEqual(MIN_SIZE);
    }
  });
  it("does the same on the guest book's prompt cards", () => {
    const out = render(byKind(sunflower, "guest-book"), longShort(), { style: "prompts", pages: 1 });
    const svg = out.pages[1].svg;
    for (const word of LONG_GROOM.split(" ")) expect(svg).toContain(word);
    for (const b of out.layout.boxes.filter((x) => /\.who\./.test(x.id))) {
      expect(b.est, b.text).toBeLessThanOrEqual(b.w + 0.01);
      expect(b.size, b.text).toBeGreaterThanOrEqual(MIN_SIZE);
    }
  });
  it("sets the tick box level with the middle of a name on two lines", () => {
    const out = render(byKind(sunflower, "guest-book"), longShort(), { style: "prompts", pages: 1 });
    const svg = out.pages[1].svg;
    const rects = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="[\d.]+" rx="\.6"/g)].map((m) => ({ x: Number(m[1]), mid: Number(m[2]) + Number(m[3]) / 2 }));
    const who = out.layout.boxes.filter((b) => b.id.startsWith("card0.who."));
    // a name's lines, by its index; each name's box is the nearest one to the left of its text
    const groups = Object.values(Object.groupBy(who, (b) => b.id.split(".")[2]));
    const offset = (lines) => {
      const box = rects.filter((r) => r.x < lines[0].x).sort((p, q) => q.x - p.x)[0];
      return box.mid - lines.reduce((a, l) => a + l.y, 0) / lines.length;
    };
    const one = groups.find((g) => g.length === 1);
    const two = groups.find((g) => g.length > 1);
    expect(two, "a wrapped name").toBeTruthy();
    expect(offset(two)).toBeCloseTo(offset(one), 1);
  });
  it("keeps short names on one line", () => {
    const out = render(byKind(sunflower, "wish-cards"), sampleProject({ lang: "en" }), { sheets: 1, sign: false });
    expect(out.layout.boxes.filter((b) => b.id.startsWith("who.")).map((b) => b.text)).toEqual(["Putri", "Yoga", "Both"]);
  });
});

describe("save-the-date calendar", () => {
  const marked = { ...sunflowerArt, motif: (cx, cy, size) => `<g data-motif="${size}" data-at="${cx} ${cy}"/>` };
  const back = (list, stock) => render(byKind(list, "save-the-date"), sampleProject({ lang: "en" }), stock ? { stock } : {});
  const cal = (out, id) => out.layout.boxes.find((b) => b.side === "back" && b.id === id);
  const textOf = (svg, s) => new RegExp(`<text[^>]*>${s}</text>`).exec(svg)[0];

  it("sets the month, weekdays and numbers in type roles a theme can change", () => {
    const plain = back(sunflower).pages[1].svg;
    expect(textOf(plain, "January 2027")).toContain('font-style="italic"');
    expect(textOf(plain, "17")).toContain('font-weight="700"');
    expect(textOf(plain, "18")).toContain('font-weight="600"');
    const list = make({
      ...sunflowerTokens,
      type: { ...sunflowerTokens.type, calMonth: { italic: false, weight: 400 }, calWeekday: { weight: 500 }, calDay: { weight: 400 }, calMark: { weight: 600 } },
    });
    const svg = back(list).pages[1].svg;
    expect(textOf(svg, "January 2027")).not.toContain("italic");
    expect(textOf(svg, "January 2027")).not.toContain("font-weight");
    expect(textOf(svg, "18")).not.toContain("font-weight");
    expect(textOf(svg, "17")).toContain('font-weight="600"');
    expect(textOf(svg, "M")).toContain('font-weight="500"');
  });
  it("draws the day's mark within its own row, clear of the date above", () => {
    const out = render(byKind(make(sunflowerTokens, marked), "save-the-date"), sampleProject({ lang: "en" }));
    const day = cal(out, "cal.d17");
    const above = cal(out, "cal.d10");
    const m = /data-motif="([\d.]+)" data-at="([\d.]+) ([\d.]+)"/.exec(out.pages[1].svg);
    const [size, cx, cy] = [Number(m[1]), Number(m[2]), Number(m[3])];
    expect(cy - size / 2).toBeGreaterThanOrEqual(day.y - 0.01);
    expect(cy + size / 2).toBeLessThanOrEqual(day.y + day.h + 0.01);
    expect(above.y + above.h).toBeLessThanOrEqual(cy - size / 2 + 0.01);
    // and clear of the next day's number
    const next = cal(out, "cal.d18");
    const nextLeft = next.x + (next.w - next.est) / 2;
    expect(cx + size / 2).toBeLessThan(nextLeft);
  });
  it("takes a stock's own day colour", () => {
    const fill = (svg) => /<circle cx="[\d.]+" cy="[\d.]+" r="[\d.]+" fill="(#[0-9A-F]+)"\/>/i.exec(svg)[1];
    const plain = fill(back(sunflower).pages[1].svg);
    const tk = { ...sunflowerTokens, stocks: sunflowerTokens.stocks.map((s, i) => (i ? { ...s, dayColor: "#2A5C47" } : s)) };
    const list = make(tk);
    expect(fill(back(list).pages[1].svg)).toBe(plain);
    expect(fill(back(list, tk.stocks[1].id).pages[1].svg)).toBe("#2A5C47");
    expect(checkTokens({ ...tk, stocks: [{ ...tk.stocks[0], dayColor: "green" }] }).join(" ")).toMatch(/dayColor/);
  });
});

describe("brochure venue panel", () => {
  const V = "Gedung Serbaguna Masjid Agung Al-Ikhlas Kecamatan Sukmajaya";
  const A = "Jl. A. Yani KM.14.400, Gang 99 (Samping DHL Express), Kelurahan Sukmajaya, Kecamatan Sukmajaya, Kota Depok, Jawa Barat 16412";
  const project = () => {
    const p = sampleProject({ lang: "id", map: "map.png", qr: "qr.png" });
    p.events = p.events.map((e, i) => ({ ...e, venue: `${V} ${i ? "Gedung B" : "Ruang Utama"}`, address: A }));
    return p;
  };
  const mapH = (out) => Number(/<image [^>]*height="([\d.]+)"[^>]*data-image="map"/.exec(out.pages[1].svg)[1]);
  // Arabesque fits them beside a full-size map, its spaces a little tighter; Boho's corners leave
  // less room, so its map gets smaller. (Which way a theme goes turns on its measured widths.)
  it("makes the map smaller before any text on it goes under 7 pt", async () => {
    for (const [id, full] of [["arabesque", true], ["boho", false]]) {
      const theme = await import(`@/themes/${id}/core-art.js`);
      const list = makeCorePieces(id, theme.tokens, theme.default);
      for (const stock of theme.tokens.stocks.map((s) => s.id)) {
        const out = render(byKind(list, "brochure"), project(), { stock });
        const small = out.layout.boxes.filter((b) => b.side === "venue" && b.size < MIN_SIZE);
        expect(small.map((b) => b.text), `${id} ${stock}`).toEqual([]);
        expect(out.warnings.join(" "), `${id} ${stock}`).not.toMatch(/smaller than 7 pt|doesn't fit/);
        if (full) expect(mapH(out), `${id} ${stock}`).toBe(46);
        else expect(mapH(out), `${id} ${stock}`).toBeLessThan(46);
      }
    }
  });
  it("keeps the map at its size when a smaller one would not help", () => {
    // an address far too long for the panel at any map size: the note stays, the map does not shrink
    const p = project();
    p.events = p.events.map((e) => ({ ...e, address: Array(12).fill(A).join(" ") }));
    const out = render(byKind(sunflower, "brochure"), p);
    expect(out.warnings.length).toBeGreaterThan(0);
    expect(mapH(out)).toBe(46);
  });
  it("keeps the map at its size when everything fits", () => {
    const out = render(byKind(sunflower, "brochure"), sampleProject({ lang: "id", map: "map.png", qr: "qr.png" }));
    expect(mapH(out)).toBe(46);
  });
});

describe("covers inside an arched frame", () => {
  const arched = make({ ...sunflowerTokens, card: "arch" });
  const middle = (boxes) => {
    const top = Math.min(...boxes.map((b) => b.y));
    const bottom = Math.max(...boxes.map((b) => b.y + b.h));
    return (top + bottom) / 2;
  };
  it("centres the guest book's covers and the wish-card sign in the frame", () => {
    const gb = render(byKind(arched, "guest-book"), sampleProject({ lang: "id" }), { pages: 1 });
    expect(middle(gb.layout.boxes.filter((b) => b.side === "cover"))).toBeLessThan(108);
    expect(middle(gb.layout.boxes.filter((b) => b.side === "cover"))).toBeGreaterThan(98);
    const wc = render(byKind(arched, "wish-cards"), sampleProject({ lang: "id" }), { sheets: 1 });
    expect(middle(wc.layout.boxes.filter((b) => b.side === "sign"))).toBeLessThan(108);
  });
  it("leaves the covers of a rectangular card where they were", () => {
    const gb = render(byKind(sunflower, "guest-book"), sampleProject({ lang: "id" }), { pages: 1 });
    expect(middle(gb.layout.boxes.filter((b) => b.side === "cover"))).toBeCloseTo(105, 0);
  });
});

describe("white margin for home printers", () => {
  const KINDS = ["invitation", "save-the-date", "thank-you", "table-numbers", "menu", "wish-cards"];
  it("is a piece option, off by default, on the pieces that fill their sheet", () => {
    for (const kind of KINDS) {
      const opt = byKind(sunflower, kind).options.find((o) => o.key === "homeMargin");
      expect(opt, kind).toMatchObject({ type: "bool", default: false, label: "Leave a white margin for home printers" });
    }
    // favor tags already sit inside a margin; the brochure and guest book print one to a page
    for (const kind of ["favor-tags", "brochure", "guest-book", "welcome-banner", "photo-prints"]) {
      expect(byKind(sunflower, kind).options.some((o) => o.key === "homeMargin"), kind).toBe(false);
    }
  });
  it("fits as many cards as stay inside the margin, turning the sheet when that fits more", () => {
    expect(sheetLayout({ PW: 297, PH: 210, cw: 148, ch: 210, cols: 2, rows: 1 })).toEqual({ PW: 297, PH: 210, cols: 2, rows: 1, per: 2, turned: false, edge: 0 });
    expect(sheetLayout({ PW: 297, PH: 210, cw: 148, ch: 210, cols: 2, rows: 1, margin: HOME_MARGIN })).toEqual({ PW: 210, PH: 297, cols: 1, rows: 1, per: 1, turned: true, edge: 5 });
    expect(sheetLayout({ PW: 210, PH: 297, cw: 105, ch: 148, cols: 2, rows: 2, margin: HOME_MARGIN })).toEqual({ PW: 297, PH: 210, cols: 2, rows: 1, per: 2, turned: true, edge: 5 });
    expect(sheetLayout({ PW: 297, PH: 210, cw: 99, ch: 210, cols: 3, rows: 1, margin: HOME_MARGIN })).toEqual({ PW: 210, PH: 297, cols: 2, rows: 1, per: 2, turned: true, edge: 5 });
    expect(sheetLayout({ PW: 297, PH: 210, cw: 148, ch: 105, cols: 2, rows: 2, margin: HOME_MARGIN })).toEqual({ PW: 210, PH: 297, cols: 1, rows: 2, per: 2, turned: true, edge: 5 });
  });
  it("keeps every card at least the margin away from the paper's edge", () => {
    for (const kind of KINDS) {
      const out = render(byKind(sunflower, kind), sampleProject({ lang: "id" }), { homeMargin: true, sheets: 1, count: 5 });
      const { w, h } = out.layout.card;
      for (const page of out.pages) {
        if (/data-sign="1"/.test(page.svg)) continue; // the wish cards' table sign: checked below
        for (const m of page.svg.matchAll(/data-card="\d+" data-w="([\d.]+)" data-h="([\d.]+)" transform="translate\(([\d.]+) ([\d.]+)\)"/g)) {
          const [x, y] = [Number(m[3]), Number(m[4])];
          expect(x, kind).toBeGreaterThanOrEqual(HOME_MARGIN);
          expect(y, kind).toBeGreaterThanOrEqual(HOME_MARGIN);
          expect(page.w - x - w, kind).toBeGreaterThanOrEqual(HOME_MARGIN - 0.01);
          expect(page.h - y - h, kind).toBeGreaterThanOrEqual(HOME_MARGIN - 0.01);
        }
        // crop marks inside the margin, where a home printer reaches; a mark with no room there
        // (the menu's turned sheet) comes closer, but no nearer the paper's edge than MARK_REACH
        for (const m of page.svg.matchAll(/<g class="cut-marks">(?:<path d="([^"]*)")?/g)) {
          for (const n of (m[1] || "").matchAll(/[MVH]([\d.]+)(?: ([\d.]+))?/g)) {
            for (const v of [n[1], n[2]].filter(Boolean).map(Number)) {
              expect(v, kind).toBeGreaterThanOrEqual(kind === "menu" ? MARK_REACH : HOME_MARGIN - 0.01);
              expect(v, kind).toBeLessThanOrEqual(Math.max(page.w, page.h) - (kind === "menu" ? MARK_REACH : HOME_MARGIN - 0.01));
            }
          }
        }
      }
    }
  });
  it("prints fewer cards a sheet, the sheet turned, with the backs still behind their fronts", () => {
    const inv = render(byKind(sunflower, "invitation"), sampleProject({ lang: "id" }), { homeMargin: true });
    expect(inv.layout.perSheet).toBe(1);
    expect(inv.pages.map((p) => [p.w, p.h])).toEqual([[210, 297], [210, 297]]);
    // a turned sheet flips the other way: columns still mirror
    expect(inv.pages[1].duplex).toBe("long");
    expect(inv.pages[1].label).toMatch(/long edge/);
    const std = render(byKind(sunflower, "save-the-date"), sampleProject({ lang: "id" }), { homeMargin: true });
    expect(std.layout.perSheet).toBe(2);
    expect(std.pages.map((p) => [p.w, p.h])).toEqual([[297, 210], [297, 210]]);
    expect(std.pages[1].duplex).toBe("short");
    expect(std.pages[1].label).toMatch(/short edge/);
    const xs = (svg) => [...svg.matchAll(/data-card="(\d)"[^>]*translate\(([\d.]+) /g)].map((m) => [m[1], Number(m[2])]);
    expect(xs(std.pages[1].svg)).toEqual(xs(std.pages[0].svg).map(([i], k, all) => [i, all[all.length - 1 - k][1]]));
    const tables = render(byKind(sunflower, "table-numbers"), sampleProject({ lang: "id" }), { homeMargin: true, count: 5 });
    const turned = ", sheet turned to 297 × 210 mm";
    expect(tables.pages.map((p) => p.label)).toEqual([`Tables 1 to 2${turned}`, `Tables 3 to 4${turned}`, `Table 5${turned}`]);
    // the print dialog names the piece's paper: every page of a turned sheet says which way it lies
    expect(inv.pages.map((p) => p.label)).toEqual(["Fronts, sheet turned to 210 × 297 mm", "Backs (print both sides, flipping on the long edge), sheet turned to 210 × 297 mm"]);
    const wish = render(byKind(sunflower, "wish-cards"), sampleProject({ lang: "id" }), { homeMargin: true, sheets: 2 });
    expect(wish.pages).toHaveLength(3);
    expect(wish.layout.cards).toBe(4);
    // the count on the option and on each page is the layout's, not a fixed 4
    expect(byKind(sunflower, "wish-cards").options.find((o) => o.key === "sheets").label).toBe("Sheets of cards (4 cards each, 2 with the white margin for home printers)");
    expect(wish.pages[1].label).toBe("Cards, sheet 1 of 2 (2 cards), sheet turned to 210 × 297 mm");
    expect(render(byKind(sunflower, "wish-cards"), sampleProject({ lang: "id" }), { sheets: 2 }).pages[1].label).toBe("Cards, sheet 1 of 2 (4 cards)");
    // the table sign goes on the same turned sheet, a quarter turn, inside the margin
    expect(wish.pages.map((p) => [p.w, p.h])).toEqual([[210, 297], [210, 297], [210, 297]]);
    expect(wish.pages[0].svg).toMatch(/<g data-sign="1" transform="translate\(205 [\d.]+\) rotate\(90\) scale\(0\.9[\d]*\)">/);
  });
  it("leaves the sheets as they were with the option off", () => {
    const inv = render(byKind(sunflower, "invitation"), sampleProject({ lang: "id" }));
    expect(inv.pages.map((p) => [p.w, p.h, p.duplex])).toEqual([[297, 210, undefined], [297, 210, "short"]]);
    expect(inv.layout.perSheet).toBe(2);
  });
});
