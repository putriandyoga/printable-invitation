# Decisions made while building the studio

You asked me not to stop and ask, so I made these calls myself while building `studio-next/`. Each one says what I decided, why, and what it would cost to undo if I got it wrong. If any of them is not what you want, tell me and I'll change it.

Date: 2026-12-29.

## How the work was run

- **Branch.** Everything was committed and pushed to `prod/dash`, the branch you approved earlier. The session later suggested `banner-fix`, but switching mid-build would have split the work in two. Undoing it costs one merge.
- **Who did what.** Themes and engine work went to the strongest model, because the look of the cards matters most. Smaller tasks went to a faster model. Every task got a separate review before it counted as done, and the whole studio got one final review.

## The app

- **Simpler copies of the cmhb-hris parts.** The layout, components and folder structure follow cmhb-hris, but the login, roles and permissions were left out because only you use the studio. They are easy to add back if you ever host it for others.
- **Protection against other websites.** I added a guard so another web page open in your browser can't secretly change your couples. The old studio had the same guard. Costs nothing.
- **Archived couples.** An archived couple can always be shown again ("Show archived") and restored, so nothing gets lost.
- **Akad hidden, not deleted.** Turning off the akad on the Details tab keeps what you typed, in case you turn it back on.
- **Export runs while you wait.** Exports run in the request, with no job queue. That suits one person on one computer. A queue would only matter if the studio were hosted for many users.
- **Bleed is lenient.** Asking for bleed on a piece that doesn't support it gives a warning, not an error.
- **Exports keep every version.** Export file names carry the date and time, so a new export never overwrites an older one.
- **Import never overwrites.** An imported couple always arrives as a new couple. Pieces that don't exist in the new theme are dropped quietly.
- **Duplicates.** A duplicate copy is marked "(copy)" and remembers which couple it came from (a new `copyOf` field). Older files without the field still work.
- **Start script.** `start.bat` rebuilds the app when the code is newer than the last build, so after an update you no longer need to delete `.next` by hand. **It was tested on Linux only, never on Windows.** Please try it once on your computer.

## Printing

- **Brochure panels are 97, 100 and 100 mm**, not three equal 99 mm panels. The panel that folds inside must be narrower for a roll fold to close flat. The total stays 297 mm.
- **Sunflower keeps its own invitation.** Its hand-made invitation stays instead of switching to the shared engine one.
- **Dark card stock and multi-up sheets.** On dark stock, cards printed several to a sheet run edge to edge. Print shops trim this with bleed. A white gutter option is in the backlog.

## Themes

- **New optional theme features.** Themes can use these, all off by default, so older themes are unchanged:
  - paper textures and an emblem (from Kawung);
  - a separate colour for small labels (from Eucalyptus), because pale accents were hard to read in print;
  - a "script" colour that turns darker on its own when the accent is too pale;
  - a "heading" colour;
  - finer letter-width settings (from Arabesque).
- **Titles shrink before they wrap.** A long title first shrinks to 75% (never below 7 pt) and only then wraps to two lines.
- **Polite Indonesian wording.** The default Indonesian texts say "Bapak/Ibu/Saudara/i" instead of "Anda".
- **Numbers on Deco and Tropical** use clearer fonts (Josefin Sans, Cormorant), because the display fonts made 1/I and 0/O look alike.
- **Fonts.** All fonts are open-licence (OFL), and their licence files are included. Where a font's licence reserves its name, the trimmed copy is declared under the theme's own name instead (for example "Boho Serif" for Lora, "Peony Script" for Parisienne); the others keep their original family names. Ivory's Libre Caslon italic is an edited copy: its everyday "st" and "sp" ligatures are switched off. Its licence reserves no name.
- **Balancing the couple's names on the Boho welcome banner.** When a long name would print much smaller than the other one, the title, date and "&" on that banner may shrink by up to 15% so the two names stay close in size. Keeping those three at full size would leave the groom at about a third of the bride's size.
- **Arabesque's decorative capitals may touch between lines of one long name.** With the very longest names, the tail of one capital (the "A" in "NABELLA") can meet a swash on the line below (the "W" in "KUSUMAWARDHANI"). This is kept as it is: touching swashes are normal for this kind of display capital, and looser line spacing would make those names 4 to 10% smaller. The overlap check allows it only between two lines of the same name, never between different texts.
- **The keepsake "&" keeps its full size.** When the bride's name has a letter that drops below the line (Ayu, Fauzan), the lines under the "&" move down into the card's free space instead of shrinking the "&".
- **Small style choices accepted as they are:**
  - Boho's script baseline;
  - Hydrangea's fixed lavender and sage tints;
  - Tropical's covered notch arcs;
  - Deco's empty large corners;
  - Kawung's uneven back corners.

## Data safety (from the final review)

- **An export stops if saving fails.** If your latest changes can't be saved first, for example because the couple is open in another tab, the export stops and says why, instead of printing an older version.
- **Closing the tab with unsaved changes.** Your browser asks "Leave site?" first.

## What's left

Open review findings that are not fixed yet are listed in `docs/backlog.md`, ordered by how much they matter to your business.
