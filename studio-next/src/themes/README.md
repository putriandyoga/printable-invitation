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
    accent: "#8A5A2B",  // script titles and lines, "&", dividers; small labels too, unless label is set
    // label: "#6E5138", // optional: small capital labels (defaults to accent; see below)
    // script: "#6E5138", // optional: small script lines (defaults to accent, or label; see below)
    accent2: "#C9A25E", // secondary: photo placeholder tint; mixed into the paper for the calendar's day disc
    muted: "#6E5138",   // kickers
    line: "#C9A25E",    // frame and rule lines
  },
  fonts: {              // CSS font-family values; the first name must be declared in fonts.css
    display: "Cinzel, Georgia, serif",
    serif: "Cormorant Garamond, Georgia, serif",
    sans: "Jost, system-ui, sans-serif",
    script: "Great Vibes, cursive",
    // title: "Great Vibes, cursive", // optional: the large titles (defaults to script; see below)
  },
  card: "rect",         // rect | arch | scallop | ticket | deco
  stocks: [             // the first is the default; each may override palette colours
    { id: "cream", label: "Cream card", color: "#F4EBDD" },
    { id: "sogan", label: "Sogan card", color: "#3B2416", ink: "#F4EBDD", names: "#F4EBDD",
      accent: "#C9A25E", muted: "#D9C4A0", line: "#C9A25E" },
  ],
  type: { kicker: { track: 0.2 } },                 // optional: override TYPE roles (layout.js)
  metrics: { display: { em: 0.6, caps: 0.74 } },    // optional: average glyph widths per font role, in em
};
```

Two optional tokens give a theme more presence without layout code:

- `texture: { backs, banner }`: the opacity (0 to 1) at which `art.pattern` fills the area inside the
  frame on the backs of the invitation, save the date and thank-you cards (`backs`) and on the welcome
  banner (`banner`). Keep it faint (Kawung uses 0.16 and 0.14, which its pattern halves again): text
  prints over it.
- `emblem: 30`: draws `art.motif` this many mm tall above the first line of the classic invitation
  front, and at 0.8 of that above the banner's welcome when it has no photo.

`bannerCorners: { tl: 36, br: 36 }` sets the size of the corner ornaments on the welcome banner
without a photo, in units of the banner's 150-unit-wide canvas (scaled up to the banner's real size;
defaults `tl` 52, `tr` 34, `bl` 34, `br` 52; each 0 to 75). The text keeps out of the corners, so
large ones narrow the welcome: Peony's peony clusters squeezed "Selamat Datang" to half its size at
52. Give only the corners you change. Ivory uses `{ tl: 34, br: 34 }`: its corners are small marks,
and the default 52 held its title and parents lines out of room they could use.

A stock's `dayColor` fills the disc behind the wedding day on the save the date's calendar. Leave it
out and the disc is `accent2` mixed into the paper (35 % on a dark stock, 42 % on a light one). Set it
when that mix turns muddy against the paper (Arabesque's emerald stock uses a green of its own).

`label` colours the small capital labels the pieces print in the accent: the event labels (AKAD
NIKAH, RESEPSI), the brochure's programme times, the menu's course headings and the quote's author.
Leave it out and they take `accent`. Set it when the accent is too pale for 3 mm capitals (aim for at
least 4.5:1 against the paper); script titles, "&" and ornaments stay on `accent`. A stock sets its
own as `labelColor` (its `label` is its name in the studio). On a stock that flips the paper's tone
without a `labelColor`, the palette's `label` is ignored and the stock's accent is used.

`script` colours the small and medium script lines: "dengan" between the families, "Dengan penuh
cinta," ("With love,"), "Undangan resmi akan menyusul", "Sampai jumpa di sana" and the bismillah.
Each stock resolves it in this order:

1. the stock's `scriptColor`;
2. `palette.script` (ignored on a stock that flips the paper's tone, like `label`);
3. the stock's label colour (`labelColor`, else `palette.label`), when the accent is under 3:1
   against that stock's paper;
4. the accent.

So a theme with a pale accent and a `label` gets readable script lines without setting `script`;
set it only when you want them in a colour of their own. The large titles ("Terima Kasih", "Menu",
"Selamat Datang") take `heading`, which is the accent, or the label colour under the same 3:1 rule;
`palette.script` does not apply to them. A theme can still colour its titles with `type.title.color`
(Eucalyptus, Hydrangea, Peony and Boho use `muted`). The "&" between the names and the ornaments stay on `accent`.

A dark stock needs its own `ink` (and usually `accent`, `muted`, `line`, `labelColor`).

### Calendar type

The save the date's calendar sets its text with four roles you can override in `type` like any other:
`calMonth` (the month and year: display font, 4.6 mm, weight 500, italic, in `names`), `calWeekday`
(the weekday initials: sans, 2.6 mm, 700, `muted`), `calDay` (the dates: serif, 3.4 mm, 600, `ink`,
lining tabular figures) and `calMark` (what changes on the wedding day: weight 700, in `names`;
it is laid over `calDay`). Turn `italic` off on `calMonth` when your display font has no italic
face, or the browser slants it falsely (Deco, Arabesque, Kawung, Tropical and Boho do). A light
serif reads better at 400 for the dates with the wedding day at 600 (Ivory, Hydrangea, Eucalyptus).

### The greeting

The Islamic opening and the closing wassalam use the `greeting` role. It takes everything from
`body` (`base: "body"`) but sets the line upright at weight 700. Override it like any other role:
Ivory sets `greeting: { weight: 600 }`, firm but no heavier than its light type. A role in `type`
may itself name a `base` role to start from: `small: { base: "detail", weight: 600 }` is the
`detail` role as your theme sets it, at 600, in place of `small`'s own defaults.

### Room below a title

Any role can set `tail`: extra room below its last line, in em of its size (0 by default). Use it
when a script's descenders run deep and a wrapped title's last line would touch what follows: Peony
sets `title: { lh: 1.15, tail: 0.15 }`, so the two lines of "Selamat Datang" stay together and the
"g" clears the line below.

### Looser leading only with room to spare

A role can set `lhTight` beside `lh`: the line pitch it keeps to when its stack has to give (it is
short of room, or a corner pinches a row). Such a stack is laid out again with every role at its
`lhTight`, so a looser `lh` is used only where it costs no row any of its size. Arabesque sets
`names: { lh: 1.2, lhTight: 1.12 }` and `amp: { lh: 1.32, lhTight: 1.05 }`: its tall "&" gets air
between wrapped names when the card has room, and the usual leading when it does not.

### Optical size

A variable font with an optical size axis (`opsz`) takes it, in Chromium, from the size in the
SVG's units, which are millimetres: a 12 mm name gets the shapes made for 12 pt text, not for the
34 pt it prints at. A role that sets `opsz: true` prints with the optical size of its real size in
points. Ivory sets it on `names`, `amp`, `bigdate` and `number`, so Bodoni Moda's large text gets
its display shapes (finer hairlines). The widths script measures such a role at that optical size;
rerun it for the theme after turning it on.

### Title font and metrics

`fonts.title` is the font of the `title` role (the large script titles). Leave it out and the titles
use `fonts.script`. Give it when the titles want another face than the short script lines.

`metrics` gives the glyph widths of each font role, so the layout can estimate how wide a line
prints without a browser. The roles are `display`, `serif`, `sans`, `script` and `title`. Every
theme measures its own:

```sh
bun scripts/font-widths.mjs kawung          # writes src/themes/kawung/widths.js, then checks it
bun scripts/font-widths.mjs kawung --check  # only checks the widths.js there is
```

and its tokens take `metrics: fittedMetrics(widths)` (from `engine/core/fontWidths.js`). The script
renders every core piece with the Putri & Yoga and long-name fixtures, in each layout and option,
and collects every font role, style and weight they print. It loads the theme's own `fonts.css` in
Chromium and measures each character (printable ASCII, every Latin-1 and Latin Extended-A letter,
the Romanian comma letters, and the quotes, dashes and dots names and addresses use) at print sizes from 2.4 to 44 mm, so a font with an optical size axis is measured
where it is widest. Advances are rounded up to 0.01 em and grouped by width, with:

- `em` and `caps`: the average lower-case and capital widths (a theme's hand-set metrics use them
  for characters they don't list);
- `max`: the width a character not listed takes: the widest the style has, so a letter nobody
  measured (a Greek name, a Vietnamese tone mark) is estimated too wide, never too narrow;
- `tnum`: the width of a tabular figure (a role printed with `nums: "tabular-nums"`);
- `capsWidths` and `capsJoin`: capitals text (set in capitals, or typed with no small letter) has
  widths of its own where they differ, since a capital beside a capital joins or kerns otherwise
  than beside a small letter; in mixed case each two capitals side by side ("IJsselmeer", "Ayu,
  MBA") add `capsJoin`, so ordinary names don't pay for capital pairs they never hold;
- `left` and `right`: the characters whose ink reaches past the start or the end of their advance
  (an italic capital, a swash), by how far. A line counts the most any character near its start or
  end reaches past it, less the widths between: the K's leg past the full stop of "Siti K.";
- one table per style: `roman`, `italic`, `bold` (600 and up) and `boldItalic`, each measured at the
  weights the pieces print it in.

Then it estimates every line the pieces print and compares it with Chromium's width, ink included:
it fails if any estimate comes out narrower. That includes each line in more than one style, whole
(the couple's one-row "Putri & Yoga" with its script "&"), and a set of names from elsewhere
("Ömer Çelik", "Łukasz Żółć", "Đặng Thị Hằng"...) and random names, some typed in capitals and
some with degrees ("Ayu, S.Pd., M.Kom."), in every printed style, each as typed and in capitals.
It also fails when 25 ordinary names ("Dewi Lestari", "Gita"...) come out more than 8 % too wide
(the median) in any style, at the size the style mostly prints, so widths that clear every odd
line can't quietly shrink every couple's names. A font that fails to load stops the script. `bun run test:print` runs the
check for every theme after the print suite, so a font file replaced under the same name fails there. A script whose joins and contextual forms make a line
wider than its letters, beyond what its measured pairs cover, gets the smallest even allowance per
character that clears its lines, plus 0.01 em (none needs one since round 7). Long lines come out 1 to 8 % wider than they print. Run it
again when you change a font or a weight, or when the fonts test says a printed weight was never
measured. Letter spacing counts after every letter, the last one too, as Chromium draws it. Chromium
also centres a line with that last spacing, so `face.line` moves a tracked line's anchor right by half
of it (all of it for a line set to end at x): the letters, not the spacing, sit on the centre.

A theme can still set `metrics` by hand, `{ em, caps, glyphs? }` per role in em, as a new theme does
before its first measurement. The defaults were measured on Playfair Display, Cormorant Garamond,
DM Sans and Dancing Script (display .56/.68, serif .49/.67, sans .58/.70, script .47/.62).
`metrics.title` starts from the script's own and overrides what it sets.

### How titles fit

A title (the `title` role, or any role whose `type` sets `heading: true`) first shrinks to keep on
one line, down to 75 % of its size and never under 7 pt. It wraps onto a second line only when it
would need less than that. On a crowded card the layout first reduces every row's size so the stack
fits the card's height, and the 75 % is measured from that reduced size. A title can therefore print
smaller than 75 % of its `TYPE` size without wrapping (Boho's welcome banner keeps "Selamat Datang"
on one line this way). That is intended: wrapping a short title there adds a line's height and
pushes the names into the corners, which reads worse than a slightly smaller title.

Other text that may wrap stays on one line only down to 95 % of its size (`LINE_FLOOR` in
`fitText.js`): two lines at full size read better than one squeezed line. Either kind wraps only
onto lines that print larger than the one line would. The couple's names go one above the other
when they don't fit on one row; a long name then follows the same rule, and so do the names beside
tick boxes (the guest book's and wish cards' "who" prompts).

A stack short of room has one order of priority:

1. Its lines keep to one line down to 86 % again (`TIGHT_LINE_FLOOR`), since wrapping makes it taller.
2. Its spaces shrink, down to 45 %.
3. The couple's names give what is still short, and only that much (`NAMES_FLOOR` in `layout.js`).
   Their "&" does not: like the date and the title, it keeps its size until step 4. They give down to 75 % of the size they would print at, and never below a line the
   piece sets smaller than them (the date or the kicker), nor under 7 pt. When a name drops a line
   as it shrinks and leaves room, the names take that room back.
4. Only then does every row shrink, step by step, the date and the title included. After each step
   the names take back what the step left free.

So the date, the title, the "&" and the other lines keep their size until the names are at their floor,
whether the names are held by their width (long names) or not. The welcome banner sets its names one
row at a time in the `names` role; those rows count as the names too (its `amp` row does not).

A row that a corner squeezes under 85 % of the size it has in the open middle of the card makes the
stack shrink a little, so the rows move clear of the corner, but only when that row gains more than
the stack and any other row lose. It tries the same order: its spaces, then the names, then every
row (the thank-you card's long names beside its corners are freed by giving, not by a smaller title).

## 3. Art

Each method returns an SVG fragment as a string, in millimetres. The last argument is the paint `o`:
`{ paper, ink, names, accent, label, script, heading, accent2, muted, line, dark, stock, card, themeId, shape(x, y, w, h) }`.
Always colour from `o`, so dark stocks work. `o.day` is the calendar's day disc colour (see
`dayColor`).

`corner` also gets two flags in `o`: `o.framed` is `false` on a face drawn without its frame, and `o.overPhoto` is `true` when the
corner sits on top of a photo. Most themes ignore them. Leave the corner out (return "") when your
ornament hangs off the frame and would float, or would cover the photo (Deco's fans do both).

An ornament with a size of its own, whatever size the piece asks for, can say how much of the corner
it really takes with `cornerSize(w, h, size, which)`: return the side of the square, in mm. The
layout keeps text out of that square instead. Deco draws every fan on a card at one radius (0.095 of
the short side, at most 14 mm), so a piece's larger and smaller corner requests still give four
matching fans, and its `cornerSize` reports the reach of that fan. Leave it out to keep the size
the piece asks for.

| Method | Draws |
|---|---|
| `defs(o)` | `<defs>` content, once per sheet. Prefix ids with the theme id (`kawung-grid`). |
| `corner(w, h, size, which, o)` | an ornament inside the `size` square at corner `which` (`tl`, `tr`, `bl`, `br`) |
| `cornerSize(w, h, size, which)` | optional: the square the corner ornament really takes, when it is not `size` |
| `frame(w, h, margin, o)` | the card frame, `margin` mm inside the trim. Use `o.shape` to follow the card shape. |
| `divider(cx, cy, half, o)` | a rule about `half` mm each side of the centre, at most 3 mm tall |
| `motif(cx, cy, size, o)` | a small emblem in a `size` square box (it may reach wider when it is only drawn large in a wide space: Arabesque's rosette spreads its vines to about twice its size from 14 mm) |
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

Look at the licence's first lines. If it says "with Reserved Font Name ..." the OFL does not let a
modified copy keep that name, and a latin or latin-ext subset is a modified copy. Declare the family in
`fonts.css` under a name of your own and use that name in `tokens.fonts`: Arabesque declares Cinzel
Decorative as "Arabesque Display", Boho declares Lora and Sacramento as "Boho Serif" and "Boho Script".
`bun run test` checks this (`registry.test.ts`, "font licences"). The files keep their own names inside;
only the declared family changes. (Sunflower's copies of Playfair Display and Dancing Script come
from versions whose licence reserves no name.)

A font can class a glyph as a mark, and Chromium then prints it with no width, on top of the letter
before it: Dancing Script does this to "·". `bun run test` catches it ("fonts", the dots and the
punctuation a couple can type, from `widths.js`). Leave that character out of the font's latin
`unicode-range` and declare one more face under the same family name that draws only it from another
of the theme's fonts, one per weight the family declares (a face whose weights differ starts a group of
its own, and text in the others falls back): Tropical's and Sunflower's `fonts.css` take "·" from
Cormorant Garamond. Then run `bun scripts/font-widths.mjs <id>` again.

## 5. Check it

```sh
bun run test                          # every kind offered, fonts and licence present, layout rules
bun run test:print                    # builds, then draws every core piece in a real browser
THEME=kawung node test-print/run.mjs test-print/themes.test.js   # only one theme
bun scripts/theme-sheet.mjs kawung    # docs/theme-sheets/kawung.png and preview.png
bun scripts/font-widths.mjs kawung    # the width tables, after a font or weight changes
```

The browser check fails on console errors, a piece that draws no text, text outside the trim, off its own card or
wider than its box, text under 7 pt, fonts that did not load (`fonts.title` too, when it is set), and text that asks
for an italic or a bold (600 and up) that `fonts.css` does not declare, which the browser would fake. It draws every
stock, and every layout or style in both languages, with Putri & Yoga and a long-name couple.

It does not see art that overlaps text or other art, a heavier face standing in for a weight that is not declared
(Amiri has 400 and 700 only, so Arabesque's `type` asks for 700 where a role would be 600), or anything wrong in
the drawings themselves: look at the sheet for those.

The sheet script also builds first; `--no-build` reuses the last build. Sunflower keeps its own
`preview.png` unless you add `--preview`.

## 6. The quality bar

Open the sheet and look at every piece. Fix it until:

- nothing is clipped, and nothing but full-bleed art touches the trim;
- all text is at least 7 pt and legible against what is behind it, on every stock;
- ornaments stay clear of text and photos, and the composition is balanced;
- corners, frame, dividers and monogram look like one family;
- the drawings are original SVG paths that look made for stationery, not clip art.
