# Backlog

This is the list of review findings that are still open in `studio-next/`. It came from the reviews done while the studio was built (one per task, plus a final review of the whole branch). Each item was checked against the code on 2026-12-29. Findings already fixed are not listed.

- Pointers are `file:line`, relative to `studio-next/`.
- **Size:** S is under an hour or two, M is about half a day to a day, L is more.
- **Value**, for a one-person stationery business: **High** means a customer can see it on a printed piece, or data can be lost. **Med** is a smaller or rarer version of that, or a real annoyance for you. **Low** is polish or tidiness.
- Within each group, the most valuable items come first.

## Print and engine quality

### 1. Peony welcome banner without a photo squeezes its title
`src/engine/core/pieces/welcome-banner.js:72` (M, High)
The large corner art leaves so little room that "Selamat Datang" breaks over two lines and "Welcome" shrinks to about half its size. Give Peony smaller banner corners, or let a theme set the corner sizes.

### 2. Long names on tick rows are cut to the first word
`src/engine/core/pieces/writing.js:46` (S, High)
On guest book and wish card questions, "Muhammad Yoga ..." can print as "Muhammad", which is not what people call him. Use the couple's short name as entered, or at least warn.

### 3. Deco corner fans are uneven and collide with photo frames
`src/themes/deco/core-art.js:142` (S, Med)
The two bottom fans differ in size, the top-right fan sits across the photo frame, and on the full-photo invitation the fans float like stamps. Cap all fans at about 20 to 22 mm and drop or move the lone ones.

### 4. Very long venue and address print under 7 pt on the brochure
`src/engine/core/pieces/brochure.js:206` (S, Med)
With a map and a QR code on the same panel, the text shrinks below readable size. The app warns, but the fix is to allow more lines or make the map smaller.

### 5. Small script lines are pale on the Deco ivory stock
`src/themes/deco/core-art.js:36` (S, Med)
The accent is about 3.55:1, just above the automatic fallback. Set a darker `scriptColor` for that stock.

### 6. Fine lines and delicate script need a printed proof
`src/themes/ivory/core-art.js:203` (S, Med)
Ivory's second ring can be about 0.08 mm and may vanish on a home printer. Deco's gold hairlines on navy and Hydrangea's small script are also at risk. Set a 0.12 mm minimum, then print one proof of each.

### 7. Save-the-date calendar has a fake italic month and heavy numbers
`src/engine/core/pieces/save-the-date.js:30` (M, Med)
Italic and weights are fixed in the engine, so fonts with no italic (Deco, Arabesque) are slanted by the browser and airy themes print heavy numbers. Make the calendar rows type roles a theme can change.

### 8. Calendar day mark crowds the neighbouring date
`src/engine/core/pieces/save-the-date.js:45` (S, Med)
The small motif on the wedding day sits close to the row above (the 10 above the 17). Move it, or draw a smaller mark below 3 mm.

### 9. Dark cards can get white edges when several are on a sheet
`src/engine/core/layout.js:423` (M, Med)
Menu and invitation sheets fill the paper, and home printers cannot print to the edge. The guide explains it; an engine option for a sheet margin or gutter would remove the problem.

### 10. Ivory's text widths only just fit
`src/themes/ivory/core-art.js:62` (S, Med)
The serif width estimate has almost no room: a little higher shrinks the banner's parents line, a little lower can overflow the bold greeting. Make the greeting's weight a type role and re-measure.

### 11. Kawung strip and gunungan read poorly in print
`src/themes/kawung/core-art.js:116` (M, Med)
The parang strip looks like rope hatching and the gunungan (line 183) looks like a leaf. Use fewer, broader blades, a wider base and stepped shoulders.

### 12. Eucalyptus olive crosses the frame line
`src/themes/eucalyptus/core-art.js:222` (S, Low)
One fruit on large bottom-right corners overlaps the hairline. Lean the stem in or inset it on that side.

### 13. Guest book and wish card covers sit low
`src/engine/core/pieces/guest-book.js:35` (S, Low)
The upper third is empty on frames with a wide arch, so the text looks bottom-heavy. Centre the cover block inside the frame.

### 14. Big titles can shrink further than the 75 % limit on crowded cards
`src/engine/core/layout.js:188` (S, Low)
The limit is measured from the already reduced size. Pass a floor based on the role's own size, or note this in the themes README.

### 15. Theme art polish: Peony, Boho, Hydrangea, Tropical
`src/themes/peony/core-art.js:141` (M, Low)
Peony blooms read like camellias; a Boho fan palm (`src/themes/boho/core-art.js:282`) looks detached; Hydrangea tag backs (`src/themes/hydrangea/core-art.js:389`) look a bit like grapes; the Tropical jungle tag back (`src/themes/tropical/core-art.js:620`) looks greyish.

### 16. Ivory frame corners look uneven
`src/themes/ivory/core-art.js:163` (S, Low)
The diamond shows on only two of four corners, and overlapped rule ends look slightly darker in low-zoom previews. Draw the diamond in the frame and keep rule ends for frameless pieces.

### 17. Ivory names could use Bodoni's display shapes
`src/themes/ivory/core-art.js:31` (M, Low)
The optical size follows millimetres, so large names get less contrast than the font can give. Allow a per-role `font-variation-settings`.

### 18. Emerald calendar highlight looks olive
`src/engine/core/pieces/save-the-date.js:46` (S, Low)
The soft gold mixed into dark green turns olive. Let a stock set its own day-highlight colour.

### 19. Two neutral sentences read as repetitive
`src/engine/core/texts.js:16` (S, Low)
With Islamic wording off, "Dengan penuh sukacita" followed by "Tanpa mengurangi rasa hormat ..." is a bit much. Shorten one.

### 20. Arabesque motif is wider than the space asked for
`src/themes/arabesque/core-art.js:635` (S, Low)
From 14 mm the vines make it about twice the requested width. Nothing collides today; note it in a comment or scale it.

## App and UX

### 1. Changing theme during a conflict silently does nothing
`src/components/couple/ChangeThemeButton.tsx:20` (S, Med)
The save is ignored while blocked, but the dialog closes as if the theme changed. Disable the button while the status is "conflict".

### 2. "You can switch back later" is only half true
`src/components/couple/ThemeSwitchDialog.tsx:109` (S, Med)
Options and ticks of pieces the new theme lacks are thrown away (`src/engine/switchTheme.js:47`). Keep them in the project, or say they will not be kept.

### 3. Coming back to a couple can raise a needless conflict
`src/hooks/useProject.ts:9` (S, Med)
A cached copy is shown without refetching, so the next edit can hit "changed in another window". Refetch when no edit is waiting, or invalidate the couple after archive and restore.

### 4. A half-typed date is saved as empty
`src/components/DateField.tsx:55` (S, Med)
Pausing while retyping a date saves no date. Keep the last valid date until the new one is complete, and save empty only when the box is cleared.

### 5. Archived list flashes the old list while loading
`src/hooks/useProjects.ts:9` (S, Low)
Ticking "Show archived" briefly shows the previous list. Drop the placeholder data or dim the list while it loads.

### 6. Long names are cut off on couple cards
`src/components/couples/CoupleCard.tsx:39` (S, Low)
There is no tooltip with the full names. Add a `title`.

### 7. "Skip photos" in the wizard really clears them
`src/components/couples/NewCoupleWizard.tsx:205` (S, Low)
It only shows after photos are added. Rename it to "Remove all".

### 8. Theme gallery links all have the same name
`src/components/themes/ThemeGallery.tsx:39` (S, Low)
A screen reader hears "Use this theme" ten times. Add `aria-describedby` with the theme name.

### 9. Theme gallery can stutter and jump while scrolling
`src/components/preview/PiecePreview.tsx:97` (S, Low)
Gallery previews all draw at once, and the placeholder height (`src/components/themes/LazyMount.tsx:22`) differs from the real cards. Share the thumbnail queue and reserve the real shape.

### 10. A failed font load is never retried in the preview
`src/engine/renderPages.js:17` (S, Low)
The preview uses a fallback font until you reload the page. Remove the cache entry when a load fails or times out.

### 11. An old project's location QR cannot be picked from its photos
`src/components/couple/EventFields.tsx:176` (M, Low)
The old studio let you choose an existing photo as the QR; this one only uploads. Add a picker only if you meet such a project.

## Data safety and robustness

### 1. A backup download can silently miss your latest edits
`src/components/couple/DataMenu.tsx:36` (S, High)
If saving fails, the download still runs and holds the older copy. Stop and show a message when `flush()` returns false, as Export does.

### 2. Edits are dropped without warning after a failed save if you click away
`src/hooks/useSaveProject.ts:149` (M, High)
The "leave site?" prompt is removed with the page, so closing the tab after moving elsewhere in the app loses them. Keep the unsaved edits and the guard above the couple page, or block in-app navigation.

### 3. A save that never answers blocks saving and export
`src/hooks/useSaveProject.ts:91` (S, Med)
The save request has no time limit (`src/services/api/apiClient.ts:4`), so later saves wait forever. Add a timeout that ends in the normal "Not saved" state.

### 4. Windows start scripts and "Open folder" were never run on Windows
`scripts/start.mjs:72` (S, Med)
`start.bat`, `setup.bat` and the Explorer call (`src/server/reveal.ts:34`) were tested on Linux only, and stopping the server there is forceful. Run through them once on your PC.

### 5. Upload limits are loose
`src/app/api/projects/[id]/photos/route.ts:19` (M, Low)
The 25 MB cap trusts the declared length, JSON bodies have no cap (`src/server/respond.ts:20`) and very large pixel sizes are accepted (`src/server/photos.ts:22`). Fine on your own computer; fix before hosting it.

### 6. Unused files pile up in a couple's folder
`src/server/projects.ts:313` (S, Low)
A failed upload record leaves a stray photo, and replacing a QR or map leaves the old file. Delete on failure; clean up unused event images.

### 7. Closing the tab within a second of typing only warns
`src/hooks/useSaveProject.ts:153` (S, Low)
The waiting edit is not sent in the background. Send it with `keepalive` when the page is hidden.

### 8. Two small gaps in the save logic
`src/hooks/useSaveProject.ts:95` (S, Low)
`flush()` can report success while a newer edit is waiting, and an early return in `send()` (line 48) would leave it stuck. Neither is reachable in normal use today.

## Tests

### 1. The print check of themes skips some combinations
`test-print/themes.test.js:104` (M, Med)
Layout variants run only in English, middle card stocks are never drawn, a piece with no text passes, and a missing italic or weight goes unnoticed. Add those cases.

### 2. Print tests depend on the old pages outside `studio-next`
`test-print/parity.js:26` (M, Med)
The comparison prints the original HTML pages from the repository. Copy them into `test-print/fixtures` before removing any old files.

### 3. Autosave and photo upload interactions are only partly tested
`src/hooks/useSaveProject.test.tsx:28` (S, Med)
No test covers leaving the page with an edit waiting, an upload followed by a save (in the hook or the store), or `apiClient`.

### 4. Three themes have no tests of their own
`src/themes/kawung/core-art.js:1` (M, Low)
Kawung, Eucalyptus and Peony rely on the shared suite. Add art tests when you next change them.

### 5. Theme art checks are thin in places
`src/themes/hydrangea/hydrangea.test.ts:71` (S, Low)
Nothing checks that Hydrangea clusters stay inside their corner, and Boho's art is not covered at all.

### 6. Some engine script colours and texture cases are not asserted
`src/engine/core/core-pieces.test.js:515` (S, Low)
Brochure, favor tag and guest book script lines, the landscape photo banner texture and an HTML-escaping case for the table label are missing.

### 7. A few screens have untested states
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
