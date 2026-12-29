# Building a theme

A theme is a set of colours, fonts and drawings. The core engine (`src/engine/core`) does the layout
of all 11 kinds of piece, so a new theme needs no layout code.

Run every command from `studio-next/`.

## 1. Scaffold it

```sh
bun scripts/new-theme.mjs kawung "Kawung Heritage"
```

This writes a working placeholder theme and adds it to `src/themes/registry.ts`:

| File | What it holds |
|---|---|
| `src/themes/<id>/core-art.js` | `tokens` (colours, fonts, card shape, stocks) and the art (the drawings) |
| `src/themes/<id>/theme.ts` | the theme's entry: name, description, `displayFont` |
| `src/themes/<id>/texts.js` | wording that differs from `src/engine/core/texts.js`, per language |
| `public/themes/<id>/fonts.css`, `fonts/` | the fonts (placeholders at first) |
| `public/themes/<id>/preview.png` | the card in the studio (blank until you run the sheet) |

Then set the `description` in `theme.ts`. A theme made for Islamic wording also sets
`suggestsIslamic: true` there.

## 2. Tokens

```js
export const tokens = {
  palette: {
    paper: "#F4EBDD",   // card colour on the default stock
    ink: "#3B2416",     // body text
    names: "#3B2416",   // optional: names, dates, big numbers (defaults to ink)
    accent: "#8A5A2B",  // script titles, "&", dividers; small labels too, unless label is set
    // label: "#6E5138", // optional: small capital labels (defaults to accent; see below)
    accent2: "#C9A25E", // secondary: calendar day disc, photo placeholder tint
    muted: "#6E5138",   // kickers
    line: "#C9A25E",    // frame and rule lines
  },
  fonts: {              // CSS font-family values; the first name must be declared in fonts.css
    display: "Cinzel, Georgia, serif",
    serif: "Cormorant Garamond, Georgia, serif",
    sans: "Jost, system-ui, sans-serif",
    script: "Great Vibes, cursive",
  },
  card: "rect",         // rect | arch | scallop | ticket | deco
  stocks: [             // the first is the default; each may override palette colours
    { id: "cream", label: "Cream card", color: "#F4EBDD" },
    { id: "sogan", label: "Sogan card", color: "#3B2416", ink: "#F4EBDD", names: "#F4EBDD",
      accent: "#C9A25E", muted: "#D9C4A0", line: "#C9A25E" },
  ],
  type: { kicker: { track: 0.2 } },                 // optional: override TYPE roles (layout.js)
  metrics: { display: { em: 0.6, caps: 0.74 } },    // optional: average glyph widths, in em
};
```

Two optional tokens give a theme more presence without layout code:

- `texture: { backs, banner }`: the opacity (0 to 1) at which `art.pattern` fills the area inside the
  frame on the backs of the invitation, save the date and thank-you cards (`backs`) and on the welcome
  banner (`banner`). Keep it faint (Kawung uses 0.16 and 0.14, which its pattern halves again): text
  prints over it.
- `emblem: 30`: draws `art.motif` this many mm tall above the first line of the classic invitation
  front, and at 0.8 of that above the banner's welcome when it has no photo.

`label` colours the small capital labels the pieces print in the accent: the event labels (AKAD
NIKAH, RESEPSI), the brochure's programme times, the menu's course headings and the quote's author.
Leave it out and they take `accent`. Set it when the accent is too pale for 3 mm capitals (aim for at
least 4.5:1 against the paper); script titles, "&" and ornaments stay on `accent`. A stock sets its
own as `labelColor` (its `label` is its name in the studio). On a stock that flips the paper's tone
without a `labelColor`, the palette's `label` is ignored and the stock's accent is used.

A dark stock needs its own `ink` (and usually `accent`, `muted`, `line`, `labelColor`). Set `metrics` when a font
is clearly wider than Playfair, Cormorant, DM Sans or Dancing Script, or long names will overflow
(the checks tell you).

## 3. Art

Each method returns an SVG fragment as a string, in millimetres. The last argument is the paint `o`:
`{ paper, ink, names, accent, label, accent2, muted, line, dark, stock, card, themeId, shape(x, y, w, h) }`.
Always colour from `o`, so dark stocks work.

| Method | Draws |
|---|---|
| `defs(o)` | `<defs>` content, once per sheet. Prefix ids with the theme id (`kawung-grid`). |
| `corner(w, h, size, which, o)` | an ornament inside the `size` square at corner `which` (`tl`, `tr`, `bl`, `br`) |
| `frame(w, h, margin, o)` | the card frame, `margin` mm inside the trim. Use `o.shape` to follow the card shape. |
| `divider(cx, cy, half, o)` | a rule about `half` mm each side of the centre, at most 3 mm tall |
| `motif(cx, cy, size, o)` | a small emblem in a `size` square box |
| `monogram(cx, cy, size, initials, o)` | the two initials (already escaped) in a badge `size` wide |
| `pattern(x, y, w, h, opacity, o)` | the texture filling a rectangle; scale it down on small areas |
| `photoFrame(x, y, w, h, o)` | decoration around a photo window (`o.shape` is the window's outline) |
| `accent(cx, cy, size, i, o)` | optional: the i-th small scattered accent |

A method you leave out prints a plain fallback. Example:

```js
import { withArtDefaults } from "../../engine/core/makeCorePieces.js";

const art = {
  divider(cx, cy, half, o) {
    return `<path d="M${cx - half} ${cy}H${cx + half}" stroke="${o.line}" stroke-width=".3"/>` +
      `<circle cx="${cx}" cy="${cy}" r="1" fill="${o.accent}"/>`;
  },
};
export default withArtDefaults(art);
```

`src/themes/sunflower/core-art.js` is a full example. Keep the art modules plain `.js` with relative
imports.

## 4. Fonts

Use SIL Open Font License fonts only, from <https://github.com/google/fonts> (folder
`ofl/<family>`), saved as files. The studio never fetches fonts from the network when it runs.

1. Put the `.woff2` files in `public/themes/<id>/fonts/`.
2. Save each family's licence there as `OFL-<Family>.txt` (the `OFL.txt` in its folder).
3. Write one `@font-face` block per file in `public/themes/<id>/fonts.css`, with the family name in
   double quotes: `font-family: "Great Vibes";` and `src: url("fonts/great-vibes-latin.woff2")`.
4. Delete the placeholder files and `OFL.txt` you no longer use.

Include latin and latin-ext (and Arabic, if the theme prints Arabic).

## 5. Check it

```sh
bun run test                          # every kind offered, fonts and licence present, layout rules
bun run test:print                    # builds, then draws every core piece in a real browser
THEME=kawung node test-print/run.mjs test-print/themes.test.js   # only one theme
bun scripts/theme-sheet.mjs kawung    # docs/theme-sheets/kawung.png and preview.png
```

The browser check fails on console errors, text outside the trim, off its own card or wider than its box, text under
7 pt, and fonts that did not load. It uses Putri & Yoga and a long-name couple.

The sheet script also builds first; `--no-build` reuses the last build. Sunflower keeps its own
`preview.png` unless you add `--preview`.

## 6. The quality bar

Open the sheet and look at every piece. Fix it until:

- nothing is clipped, and nothing but full-bleed art touches the trim;
- all text is at least 7 pt and legible against what is behind it, on every stock;
- ornaments stay clear of text and photos, and the composition is balanced;
- corners, frame, dividers and monogram look like one family;
- the drawings are original SVG paths that look made for stationery, not clip art.
