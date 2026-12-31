# Backlog

This is the list of review findings that are still open in `studio-next/`. It came from the reviews done while the studio was built (one per task, plus a final review of the whole branch). Each item was checked against the code on 2026-12-31. Findings already fixed are not listed.

- Pointers are `file:line`, relative to `studio-next/`.
- **Size:** S is under an hour or two, M is about half a day to a day, L is more.
- **Value**, for a one-person stationery business: **High** means a customer can see it on a printed piece, or data can be lost. **Med** is a smaller or rarer version of that, or a real annoyance for you. **Low** is polish or tidiness.
- Within each group, the most valuable items come first.

## Print and engine quality

### 1. Print a proof of the finest lines and Hydrangea's small script
`src/themes/hydrangea/core-art.js:40` (S, Med)
Structural lines in Ivory, Deco and Hydrangea now print at least 0.12 mm, but nobody has printed them yet. Print one proof of each on a home inkjet and at a shop. Check Hydrangea's 3.3 mm Alex Brush line ("Dengan penuh cinta," on the favor tags), Kawung's 0.12 mm paper slits and small diamonds in the parang strip on the favor tags (they may fill in on an inkjet), and the thin petal and leaf strokes other themes use for shading, which were left as drawn.

### 2. Ivory names could use Bodoni's display shapes
`src/themes/ivory/core-art.js:33` (M, Low)
The optical size follows millimetres, so large names get less contrast than the font can give. A per-role `font-variation-settings` would need adding to every text writer, and the measured widths (`src/themes/ivory/widths.js`, written by `scripts/font-widths.mjs`) would need an optical size of their own per role, measured and checked as the others are. The widths script made the second half cheap, but not the first, so it was left.

### 3. Script lines are fitted to the lines the fixtures print
`scripts/font-widths.mjs:335` (S, Low)
Great Vibes (Kawung), Allura (Eucalyptus) and Pinyon Script (Ivory) join their letters, so a line prints up to 2.5 % wider than its letters added up. The widths script adds the smallest even allowance per letter that clears every script line the Putri and long-name fixtures print, plus 0.01 em. A couple's own text in a script role (a custom welcome or menu title) could still come out a fraction wider than estimated. If one ever overflows in the browser check, add its text to the fixtures and run the script again.

### 4. Letter-spaced centred lines sit half a space left of centre
`src/engine/core/layout.js:187` (S, Low)
Chromium adds letter spacing after the last letter too, and centres the line with it, so a tracked label ("TO THE WEDDING OF", the date lines) sits half its letter spacing left of the centre: 0.1 to 0.5 mm on most pieces. The width estimates now count that space, so nothing overflows, but centring would need the anchor moved right by half the spacing.

### 5. Dancing Script draws "·" as an empty glyph
`src/themes/tropical/core-art.js:44` (S, Low)
Measured at 0 em in Tropical's and Sunflower's Dancing Script copies. No piece prints a "·" in a script role today (the dotted dates use the date roles), so nothing is missing. A couple who types one in a script text would get a gap; the widths script counts it as 0.05 em.

### 6. Long names give back size even where they had not grown
`src/engine/core/layout.js:76` (S, Low)
In a stack short of room, names that fill their width now shrink by up to 10 % (`NAMES_GIVE`) before the title, the "&" and the date shrink. That keeps a title from getting smaller because better width estimates let the names grow, but it applies to every long-name stack: with the extreme long-name fixture, names on some Boho, Sunflower and Eucalyptus pieces print 5 to 11 % smaller than before round 5 while their title grows by about as much. No name goes under 7 pt. If a customer's long names look too small, lower the step or let it stop once the title is back at its size.

### 7. With very long bride names some dates and titles are still smaller than before round 5
`src/engine/core/layout.js:230` (M, Med)
With a bride name longer than the long-name fixture's, some dates and titles print 13 to 22 % smaller than at d8466c9 without any overflow to justify it. Example: the Tropical photo-top date goes from 4.14 to 3.22 mm. Found in the round 5 re-review. Give dates and titles a floor at their pre-round-5 size, or stop names growing once another row would shrink, and add the longer name to the fixtures.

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

Nothing open.
