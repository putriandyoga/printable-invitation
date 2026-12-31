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

### 3. Long names give up to a quarter of their size, and a few rows are still a little smaller than before round 5
`src/engine/core/layout.js:78` (S, Low)
A stack short of room now gives in one order: tight lines, spaces, then the couple's names (down to `NAMES_FLOOR`, 75 %, never below a line set smaller than them, never under 7 pt), then every row. Their "&" is not in the names' share: like the date and the title, it shrinks only with the whole stack. With the long and longer bride-name fixtures, names print up to 20 % smaller than at d8466c9 (Hydrangea welcome banner 20 %, Ivory invitation 17 %, Eucalyptus and Boho welcome banners 15 %). Most dates, titles and "&"s keep their size, but where the names alone can't free enough room the whole stack shrinks, and these rows come out smaller than at d8466c9 although they did not overflow there:

- Kawung menu title "Menu": 15 to 14.75 mm (1.7 %). The estimate puts it 0.6 mm over its 36 mm corner band; Chromium measures 35.99 mm.
- Boho, Arabesque and Eucalyptus table numbers with the long fixture: date 2.6 to 2.5 mm and "MEJA" 4 to 3.8 mm, so the names, pinched at 2.77 mm before, can print at 3.92 mm and stay above the "MEJA" line.
- Boho photo welcome banner with the longer bride's name: date 4.1 to 3.9 mm and title 11.48 to 10.92 mm (4.9 %), because the names stay at least as large as the date.
- Arabesque wish cards with the longer bride's name: the heading prints 18.81 to 17.92 mm ("Titip Ucapan & Doa") and 18.19 to 17.15 mm ("Leave us a little wish"), the same as after round 5. This stack is not short of room: its names print larger than at d8466c9 (9.28 to 11.39 mm), so the stack is taller and the heading sits higher in the arch, where it is narrower. Stopping that would need the names to give when another row loses width, not only height.
- Deco invitation, Islamic greeting with the long fixtures: 3.75 to 3.72 mm (0.8 %).
- No-photo welcome banners with the long names: the "&" 11.05 to 9.06 mm (18 %) on Arabesque and 11.05 to 9.94 mm (10 %) on Eucalyptus and Tropical, and Arabesque's date 5.24 to 4.92 mm. The same as after round 5 (7115525).
- Smaller rows of 6 % or less with the long or longer names, none overflowing at d8466c9: table numbers "&" 4.8 to 4.56 mm (Arabesque, Boho, Eucalyptus); Deco photo-top invitation date 4.6 to 4.37 mm and "&" 9 to 8.55 mm; Deco framed photo prints "&" 6.27 to 5.94 mm; Boho thank-you without a photo date 2.8 to 2.66 mm; Tropical welcome banner date 5.62 to 5.4 mm; Hydrangea welcome banner "&" 11.05 to 10.5 mm; Boho photo welcome banner "&" 7.79 to 7.41 mm.
- Boho thank-you without a photo, long fixtures: the "&" 5.6 to 5.32 mm, with the stack's step that frees the names from the corners (round 5's pinch rule).
- Ordinary names ("Siti Nur Aisyah Humaira & Ahmad Fauzan Alfarizi", "Anastasia Kirana & Bartholomeus Aryasatya"), all from round 5 and no smaller now than after it: the no-photo welcome banners' title, kicker and "&" (up to 18 %, Arabesque "Welcome" 19 to 15.58 mm, after round 5 14.06 mm), where round 5's pinch rule frees a groom's name that the corner squeezed to 4.2 mm; Arabesque menu "Menu" 15 to 13.13 mm; Boho invitation with the guest label, the venue line 3.9 to 3.48 mm.

These sizes were measured before round 7, whose widths take in every pair of letters a name can hold (a script's joins, kerning, a swash capital's room), so some rows can now differ by a few percent either way; Arabesque's brochure, for one, now keeps its venue map at full size with the long fixtures, its spaces a little tighter.

If a customer's long names look too small, raise `NAMES_FLOOR`; if the title or date matter more on a piece, lower it.

## App and UX

Found in the round 7 walkthrough (a new couple from start to export, at 1440 × 900 and 1024 × 768) and not fixed yet. The fixed ones are in `.superpowers/sdd/improve/r7-report.md`.

### 1. The guide's screenshots show the old screens
`docs/guide/img/` (S, Med)
`new-couple.png`, `pieces.png`, `export.png` and `details.png` were taken before round 7: they show Next under the themes, the preview under the options, a "Download" menu and English parents' examples. The words in the guide are up to date. Take them again with a sample couple.

### 2. Ticking a piece lags a little
`src/components/pieces/PieceList.tsx:77` (S, Low)
Each tick saves the couple, and the new copy redraws all eleven thumbnails, so the box shows its tick about 0.1 s later. Redraw only the thumbnails whose piece changed.

### 3. The kind badge repeats the piece's name
`src/components/pieces/PieceList.tsx:66` (S, Low)
"Invitation [Invitation]", "Brochure [Brochure]", "Menu cards [Menu]" in the Pieces list, the Pieces heading and the Export list. Hide the badge when it says the same as the name.

### 4. PDF names are long and cut off
`src/components/export/FileList.tsx` (S, Low)
At 1440 wide the list shows "brochure-a4-landscape-20261231-10…" in a typewriter font; the date is shown again under it. Show the piece and paper in plain words, and the file name only on hover.

### 5. Dialogs let the keyboard leave them
`src/components/couples/CoupleCard.tsx:117`, `src/components/couples/ImportButton.tsx:66` (S, Low)
The Archive question and the import summary don't keep Tab inside the dialog (Change theme does), and the import summary closes on Escape only while the focus is inside it.

### 6. The calendar buttons of different events read the same
`src/components/DateField.tsx:110` (S, Low)
Each event's date has an "Open calendar for Date" button; a screen reader can't tell them apart. Name the event in it, as the Remove buttons now do.

### 7. Smaller wording points
(S, Low)
- Change theme: the chosen theme's description shows under the whole grid, far from the card (`src/components/couple/ThemeSwitchDialog.tsx`).
- Settings, About: "Open folder: Available on this computer" is unclear; say "Open folder works here" or drop the row.
- Details: "Nickname intro" with the example "biasa disapa" says little to an English couple; give an English example when the couple is in English, as the parents' fields now do.
- Pieces at 1440 wide: the options column is narrow, so a theme's four card stocks wrap to two rows.

## Data safety and robustness

### 1. Windows start scripts and "Open folder" were never run on Windows
`scripts/start.mjs:72` (S, Med)
`start.bat`, `setup.bat` and the Explorer call (`src/server/reveal.ts:34`) were tested on Linux only, and stopping the server there is forceful. Run through them once on your PC.

### 2. A second tab on the same couple offers the first tab's waiting edits
`src/hooks/useSaveProject.ts:387` (S, Low)
Each tab keeps its own draft and clears only its own, or the one it was offered. A second tab opened on the same couple while the first still has an edit waiting (under a second, or while the studio is down) offers that edit, and moves it out of the first tab's reach. Restore merges it field by field, so it never undoes a newer saved value, and the first tab writes its draft again with its next edit, and when it is hidden or closed. What is left: the first tab killed outright (the browser crashes) after the second tab's Discard loses those edits, and the second tab's question is confusing while the first is still open. A fix would let each open tab announce itself (`BroadcastChannel`) and skip the drafts of tabs still open.

## Tests

Nothing open.

## Code hygiene

Nothing open.
