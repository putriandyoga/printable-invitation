# Backlog

This is the list of review findings that are still open in `studio-next/`. It came from the reviews done while the studio was built (one per task, plus a final review of the whole branch). Each item was checked against the code on 2026-12-29. Findings already fixed are not listed.

- Pointers are `file:line`, relative to `studio-next/`.
- **Size:** S is under an hour or two, M is about half a day to a day, L is more.
- **Value**, for a one-person stationery business: **High** means a customer can see it on a printed piece, or data can be lost. **Med** is a smaller or rarer version of that, or a real annoyance for you. **Low** is polish or tidiness.
- Within each group, the most valuable items come first.

## Print and engine quality

### 1. Print a proof of the finest lines and Hydrangea's small script
`src/themes/hydrangea/core-art.js:40` (S, Med)
Structural lines in Ivory, Deco and Hydrangea now print at least 0.12 mm, but nobody has printed them yet. Print one proof of each on a home inkjet and at a shop. Check Hydrangea's 3.3 mm Alex Brush line ("Dengan penuh cinta," on the favor tags), Kawung's 0.12 mm paper slits and small diamonds in the parang strip on the favor tags (they may fill in on an inkjet), and the thin petal and leaf strokes other themes use for shading, which were left as drawn.

### 2. Other themes' width estimates were never fitted to the real fonts
`src/engine/core/fitText.js:13` (M, Med)
Ivory's serif estimates are now fitted in Chromium per style (`src/themes/ivory/core-art.js:66`), each capital and wide letter listed. The other themes still use one em per font, made for their widest style, so their italic lines print a little smaller than they could. Fit them the same way, a theme at a time, checking the snapshots for overflow.

### 3. Short lines shrink to stay on one line instead of wrapping
`src/engine/core/fitText.js:204` (S, Low)
A wrapping line stays on one line down to 86% of its size. The favor tag's thank-you line now wraps below 95% (`src/engine/core/pieces/favor-tags.js:36`), but others still shrink. For example, Ivory's brochure prints a parents line (long-name fixture) on one line at 3.1 mm where two lines at 3.3 fit. (A full save-the-date address, kelurahan to postcode, now takes up to three lines at 3.1 mm instead of two at about 2.2.) Consider a higher floor for short body lines after a proof print.

### 4. Ivory names could use Bodoni's display shapes
`src/themes/ivory/core-art.js:31` (M, Low)
The optical size follows millimetres, so large names get less contrast than the font can give. A per-role `font-variation-settings` would need adding to every text writer and its own width estimates, so it was left.

### 5. Deco's guest book prompts overflow with long names
`src/themes/deco/core-art.js:1` (S, Med)
The browser check now draws every layout and style (it drew none before, see `test-print/themes.test.js`). On Deco's guest book in the prompts style, the long-name fixture prints "Muhammad Yoga" 20.5 mm wide in a 19.67 mm box (Indonesian) and "Both" 6.4 mm wide in a 6.05 mm box (English) on every inside page. Fit Deco's width estimates to these lines (see Print 2), then remove the two entries from `KNOWN` in the test.

### 6. Arabesque asks for Amiri at 600, which it doesn't have
`src/engine/core/layout.js:47` (S, Low)
The calendar dates, the brochure's programme and the menu's dishes ask for weight 600; Amiri has 400 and 700, so they print in the 700 face. Nothing is faked, but set those roles to 700 (or 400) in Arabesque's `type` so the tokens say what prints, and check the snapshots.

## App and UX

Nothing open.

## Data safety and robustness

### 1. Windows start scripts and "Open folder" were never run on Windows
`scripts/start.mjs:72` (S, Med)
`start.bat`, `setup.bat` and the Explorer call (`src/server/reveal.ts:34`) were tested on Linux only, and stopping the server there is forceful. Run through them once on your PC.

### 2. Closing the tab just after an edit can still lose it
`src/hooks/useSaveProject.ts:258` (M, Low)
Hiding the page sends a waiting edit as a keepalive request, which outlives the tab. Two cases still rely on the browser's "leave this page?" question: an edit made while another save is on its way (it is sent only once that one lands, so a closed tab never sends it), and a couple whose project is over 60 KB (browsers refuse bigger keepalive requests). A fix would send such an edit with `navigator.sendBeacon` or keep a copy in `localStorage` to offer on the next visit.

## Tests

Nothing open.

## Code hygiene

### 1. Nine font families keep a name their licence reserves
`src/themes/registry.test.ts:1` (M, Low)
The OFL forbids a modified copy, which a latin or latin-ext subset is, to keep a Reserved Font Name. Arabesque's Cinzel Decorative is now declared as "Arabesque Display". These are still declared under their own names: Lora and Sacramento (Boho), Josefin Sans (Deco), Lato, Parisienne and Playfair Display (Peony), Dancing Script, Marcellus and Raleway (Tropical). The licence of Sunflower's copies of Playfair Display and Dancing Script reserves no name, and Sunflower's bespoke HTML pieces use those names directly. Rename each in its `fonts.css` and `tokens.fonts` (the prints don't change, only the name), then take it off `RESERVED_STILL_IN_USE` in the test. The files' own name tables still say the original names; rewriting them is optional.
