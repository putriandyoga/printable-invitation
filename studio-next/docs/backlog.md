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

Also check Ivory's large names, "&", big date and table numbers. Since round 9 they print with Bodoni Moda's display optical size, whose thin strokes are much finer: about 0.064 mm on a 12 mm name, against 0.22 mm before. They may break up on a home inkjet, or fill in on the onyx stock. If they do, cap `opszOf` for Ivory at about 20 in `src/themes/ivory/core-art.js`.

And check the accent "&" at small sizes, such as the favor tags, in Eucalyptus's sage and Sunflower's gold (their contrast is about 2.1 to 2.2:1; see item 3).

### 2. Long names give up to a quarter of their size, and a few rows are still a little smaller than before round 5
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

### 3. Round 9's visual audit: what was seen and left
Found by rendering every theme and piece with the standard, long and short ("Ayu & Bima") couples, in both languages; see `.superpowers/sdd/improve/r9-report.md`. The more visible first.

- **Sunflower's longest names print small** (S, Low). The pages print the couple on one line, as the source does, and break onto two or three lines only when one line would go under 7 pt. So with the longest fixture, a sign's names can print at 4 to 6 mm where the source prints 17 mm. Two lines at a larger size would look better on the large signs, but would move the rows below them.
- **A faint "&"** (Low). The accent "&" is under 3:1 against its card in Eucalyptus (sage, 2.1), Sunflower (2.2), Ivory (2.5), Peony (2.5) and Hydrangea (2.7). It is a large decorative glyph in a deliberately soft colour, and a couple would not see it as a fault. Check the small ones (the favor tags) on the proof print (item 1).
- **Arabesque's wrapped names with long couples** (Low). The looser leading that keeps the "&" off the names applies only where it costs no row any size. On the welcome banner, wish cards, guest book and table numbers with long names, the "&" sits close to the names again, as it did before round 9.
- **Arabesque's swash capitals touch between the lines of a wrapped name** (S, Med). Cinzel Decorative's tails (A, R, K) and its tall swashes (W, K) reach into the gap between two lines of one name. Mostly they pass between letters, but with the longer bride's name, the tail of the "A" in "NABELLA" meets the swash of the "W" in "KUSUMAWARDHANI" under it, on the welcome banner and the wish-card sign. On the thank-you card, table numbers and menu the same lines come within 0.14 em of each other (letter boxes) but do not touch. Leading of 1.2 instead of 1.12 clears it, but costs the names 4 to 10% of their size on the banner, wish cards, guest book and table numbers, which the round 9 ruling (no size smaller than at c99907b) forbids. Decide: a looser leading at that cost, or a plain capital for the lines after the first. The overlap test (test-print/overlap.test.js) compares real glyph ink, so it reports only the touching pair, and allows it (two lines of the same name, up to 0.15 em).
- **Brochure's venue panel without a map** (S, Low). With no map image the "Lokasi Acara" panel holds only the address, and looks empty next to the other two.
- **The date tight under the names** (Low). On the wish-card sign, guest-book cover and polaroid photo print, the date sits close under the names (it is set as a caption, and its gap shrinks with the stack).
- **"happiest / day." breaks** (Low). The thank-you back message can break with one word on its last line in narrower themes.
- **Arabesque's bottom corners** (Low). The two bottom corner flourishes are drawn a little differently from each other.

## App and UX

Nothing open. Round 9 fixed the Export list's file names and the card stocks' wrap at 1024; see `.superpowers/sdd/improve/r9-report.md`.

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
