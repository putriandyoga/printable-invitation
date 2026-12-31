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

## App and UX

### 1. Theme gallery can stutter and jump while scrolling
`src/components/preview/PiecePreview.tsx:97` (S, Low)
Gallery previews all draw at once, and the placeholder height (`src/components/themes/LazyMount.tsx:22`) differs from the real cards. Share the thumbnail queue and reserve the real shape.

### 2. A failed font load is never retried in the preview
`src/engine/renderPages.js:17` (S, Low)
The preview uses a fallback font until you reload the page. Remove the cache entry when a load fails or times out.

### 3. An old project's location QR cannot be picked from its photos
`src/components/couple/EventFields.tsx:176` (M, Low)
The old studio let you choose an existing photo as the QR; this one only uploads. Add a picker only if you meet such a project.

## Data safety and robustness

### 1. Windows start scripts and "Open folder" were never run on Windows
`scripts/start.mjs:72` (S, Med)
`start.bat`, `setup.bat` and the Explorer call (`src/server/reveal.ts:34`) were tested on Linux only, and stopping the server there is forceful. Run through them once on your PC.

### 2. Upload limits are loose
`src/app/api/projects/[id]/photos/route.ts:19` (M, Low)
The 25 MB cap trusts the declared length, JSON bodies have no cap (`src/server/respond.ts:20`) and very large pixel sizes are accepted (`src/server/photos.ts:22`). Fine on your own computer; fix before hosting it.

### 3. Unused files pile up in a couple's folder
`src/server/projects.ts:313` (S, Low)
A failed upload record leaves a stray photo, and replacing a QR or map leaves the old file. Delete on failure; clean up unused event images.

### 4. Closing the tab within a second of typing only warns
`src/hooks/useSaveProject.ts:193` (S, Low)
The waiting edit is not sent in the background. Send it with `keepalive` when the page is hidden.

## Tests

### 1. The print check of themes skips some combinations
`test-print/themes.test.js:104` (M, Med)
Layout variants run only in English, middle card stocks are never drawn, a piece with no text passes, and a missing italic or weight goes unnoticed. Add those cases.

### 2. Print tests depend on the old pages outside `studio-next`
`test-print/parity.js:26` (M, Med)
The comparison prints the original HTML pages from the repository. Copy them into `test-print/fixtures` before removing any old files.

### 3. Autosave and photo upload interactions are only partly tested
`src/hooks/useSaveProject.test.tsx:28` (S, Med)
No test covers the page unmounting with an edit waiting, an upload followed by a save (in the hook or the store), or `apiClient`.

### 4. Hydrangea's clusters are not checked against their corner
`src/themes/hydrangea/hydrangea.test.ts:71` (S, Low)
Nothing checks that Hydrangea clusters stay inside their corner, as Eucalyptus's olives now are (`src/themes/eucalyptus/eucalyptus.test.ts`).

### 5. Some engine script colours and texture cases are not asserted
`src/engine/core/core-pieces.test.js:515` (S, Low)
Brochure, favor tag and guest book script lines, the landscape photo banner texture and an HTML-escaping case for the table label are missing.

### 6. A few screens have untested states
`src/components/themes/ThemeDetail.tsx:37` (M, Low)
No tests for the Download menu, photo drag-reorder, the gallery loading skeleton or the "keeps its own card colours" note.

## Code hygiene

### 1. Remove dead code
`src/components/ActionButton.tsx:1` (S, Low)
`ActionButton` and the `framer-motion` dependency (`package.json:18`) are unused. The photo DELETE route (`src/app/api/projects/[id]/photos/[file]/route.ts:31`) has no caller in the app.

### 2. A theme scaffold that fails leaves half a theme behind
`scripts/new-theme.mjs:145` (S, Low)
The retry then says the theme already exists. Remove the new folders on failure.

### 3. Unknown `texture` keys are accepted and do nothing
`src/engine/core/tokens.js:65` (S, Low)
A typo is silent. Allow only `backs` and `banner`.

### 4. Theme switching can drop a ticked piece in a future theme
`src/engine/switchTheme.js:40` (S, Low)
An unticked entry can take the only slot of a kind first. No theme has two pieces of one kind today; process ticked entries first.

### 5. Themes README is slightly behind
`src/themes/README.md:90` (S, Low)
It leaves Hydrangea out of the themes that colour titles with `muted`, and does not say what the browser check misses (overlapping art, synthetic italics).

### 6. Old ported tests are unchecked by TypeScript
`src/engine/page.test.ts:2` (M, Low)
Seven test files carry `@ts-nocheck`. Type them when you touch them.

### 7. A font licence has a reserved name
`public/themes/arabesque/fonts/OFL-CinzelDecorative.txt:1` (S, Low)
The licence reserves the name "Cinzel" and the trimmed font files keep it. This was accepted as common practice; rename the family if you want to be strict, since you sell the prints.
