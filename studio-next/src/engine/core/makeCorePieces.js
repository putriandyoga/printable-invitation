// Pure ES module: usable from Node and the browser.
// makeCorePieces(themeId, tokens, art, { only }) -> the theme-aware core pieces, one per kind, with
// piece id = kind. Layout is generic (layout.js), character comes from the theme: its ThemeArt
// draws the ornaments, its ThemeTokens give colour, fonts and card shape.
//
// ThemeArt: every method returns an SVG fragment string in mm and gets, as its last argument, the
// paint `o` = { paper, ink, names, accent, accent2, muted, line, dark, stock, card, themeId,
// shape(x, y, w, h) -> path d of the card shape }:
//   defs(o)                              <defs> (or its content) every sheet carries once
//   corner(w, h, size, which, o)         ornament inside the size x size square at corner which
//                                        ("tl" | "tr" | "bl" | "br") of a w x h card; o.framed is
//                                        false on a card drawn without its frame, o.overPhoto true
//                                        where a piece lays the corner over a photo's corner
//   frame(w, h, margin, o)               the card frame, margin mm in from the trim (follow o.shape)
//   divider(cx, cy, half, o)             a rule centred on (cx, cy), about half mm each side, <= 3 mm tall
//   motif(cx, cy, size, o)               a small emblem in a size x size box centred on (cx, cy)
//   monogram(cx, cy, size, initials, o)  the couple's initials [bride, groom] (escaped) in a size-wide badge
//   pattern(x, y, w, h, opacity, o)      the theme's texture filling the rect
//   photoFrame(x, y, w, h, o)            decoration around a photo window (o.shape is the window's shape)
//   accent?(cx, cy, size, i, o)          optional: the i-th small scattered accent (butterfly, star...)
import { checkTokens } from "./tokens.js";
import invitation from "./pieces/invitation.js";
import saveTheDate from "./pieces/save-the-date.js";
import thankYou from "./pieces/thank-you.js";
import tableNumbers from "./pieces/table-numbers.js";
import menu from "./pieces/menu.js";
import favorTags from "./pieces/favor-tags.js";
import brochure from "./pieces/brochure.js";
import guestBook from "./pieces/guest-book.js";
import wishCards from "./pieces/wish-cards.js";
import welcomeBanner from "./pieces/welcome-banner.js";
import photoPrints from "./pieces/photo-prints.js";

// Every kind a theme needs, in the spec's order (all but "extra").
export const CORE_KINDS = [
  "invitation", "save-the-date", "brochure", "guest-book", "wish-cards", "welcome-banner",
  "thank-you", "table-numbers", "menu", "favor-tags", "photo-prints",
];
const BUILDERS = {
  invitation, "save-the-date": saveTheDate, brochure, "guest-book": guestBook, "wish-cards": wishCards, "welcome-banner": welcomeBanner,
  "thank-you": thankYou, "table-numbers": tableNumbers, menu, "favor-tags": favorTags, "photo-prints": photoPrints,
};
export const ART_METHODS = ["defs", "corner", "frame", "divider", "motif", "monogram", "pattern", "photoFrame"];

const r2 = (n) => Math.round(n * 100) / 100;

// Plain stand-ins for art methods a theme leaves out, so a half-drawn theme still prints.
const FALLBACK = {
  defs: () => "",
  corner: () => "",
  frame: (w, h, m, o) => `<path d="${o.shape(m, m, w - 2 * m, h - 2 * m)}" fill="none" stroke="${o.line}" stroke-width=".35"/>`,
  divider: (cx, cy, half, o) =>
    `<path d="M${r2(cx - half)} ${r2(cy)}H${r2(cx - 2.2)}M${r2(cx + 2.2)} ${r2(cy)}H${r2(cx + half)}" stroke="${o.line}" stroke-width=".3" fill="none"/>` +
    `<circle cx="${r2(cx)}" cy="${r2(cy)}" r=".9" fill="${o.accent}"/>`,
  motif: (cx, cy, size, o) => `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(size / 4)}" fill="none" stroke="${o.accent}" stroke-width=".35"/>`,
  monogram: (cx, cy, size, ini, o) =>
    `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(size / 2 - 0.4)}" fill="none" stroke="${o.line}" stroke-width=".35"/>` +
    `<text x="${r2(cx)}" y="${r2(cy + size * 0.1)}" text-anchor="middle" font-size="${r2(size * 0.3)}" fill="${o.names}">${ini[0]} &amp; ${ini[1]}</text>`,
  pattern: () => "",
  photoFrame: (x, y, w, h, o) => `<path d="${o.shape(x, y, w, h)}" fill="none" stroke="${o.line}" stroke-width=".35"/>`,
};

export function withArtDefaults(art) {
  const out = { ...FALLBACK };
  for (const k of Object.keys(art || {})) if (typeof art[k] === "function") out[k] = art[k].bind(art);
  return out;
}

/**
 * @param {string} themeId
 * @param {any} tokens ThemeTokens (see tokens.js)
 * @param {any} art ThemeArt (see above)
 * @param {{ only?: string[] }} [o] only these kinds (default: all core kinds)
 */
export function makeCorePieces(themeId, tokens, art, { only } = {}) {
  const problems = checkTokens(tokens);
  if (problems.length) throw new Error(`Theme ${themeId}: ${problems.join("; ")}`);
  const env = { themeId, tokens, art: withArtDefaults(art) };
  const kinds = Array.isArray(only) ? CORE_KINDS.filter((k) => only.includes(k)) : CORE_KINDS;
  return kinds.map((k) => ({ ...BUILDERS[k](env), core: true }));
}

export default makeCorePieces;
