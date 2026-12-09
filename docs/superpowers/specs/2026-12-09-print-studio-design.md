# Print studio: design

Date: 2026-12-09
Status: updated with the owner's answers, waiting for approval

## Intent

Putri is turning the wedding stationery she made for her own wedding into a
product. Couples buy **physical printed items** (invitations, guest books,
keepsakes, banners and so on), and Putri prints and delivers them.

The print studio is the tool she uses to make those orders. She enters a
couple's details once, picks a theme and the pieces they bought, and gets
print-ready PDFs to take to the print shop. Today each design is a separate
HTML page with the couple's details typed into it, so every new order would
mean editing about 14 files by hand. That doesn't scale to paying customers.

This is website 1 of 2. Website 2 comes later: an online site where couples
manage their digital invitation and virtual photobooth. It is out of scope
here, but the project data defined below should be reusable by it.

## Who uses it

Only Putri, on her own Windows computer. Couples never see or touch the
studio. It is not on the internet.

## Goals

1. One **project per couple**, saved as files on disk, that can be reopened
   months later to reprint an order.
2. Enter the couple's details **once**; every piece fills in from them.
3. **Themes**, where each theme is its own complete design (its own shapes,
   layouts, ornaments and type), not a recolour. Sunflower Romance is the
   first theme and Garden (pink and green, mostly white) the second. Adding
   a theme must not need changes to the studio itself.
4. **Every existing printable** becomes a piece in the Sunflower theme (list
   below), printing the same as it does today.
5. **One-click PDF export** at the exact paper size, without the browser's
   print dialog, ready for a print shop.
6. Works **fully offline**, fonts included.

## Non-goals (v1)

- Couple accounts, logins, payments, online hosting.
- Digital invitation, virtual photobooth, virtual photoshoot (website 2).
- Themes beyond Sunflower Romance and Garden.
- A visual drag-and-drop editor. Pieces are designed in code; Putri edits
  content (text, photos, options), not layouts.
- Selling or distributing the studio itself.

## Anti-goals (would make it a failure even if it works)

- A PDF that doesn't match the on-screen preview, or that a print shop
  can't use (wrong size, missing fonts, cut-off edges).
- Losing a customer's project or photos.
- Pieces flattened into generic templates: each theme's pieces must keep
  their own character, as the current pages have.
- Reachable from other devices on the network: the studio holds customers'
  personal details and Putri's paid designs.

## Constraints

- Windows. Start with one double-click (a `.bat` file or shortcut) that
  starts the app and opens it in the browser.
- One-time setup: install Node.js (LTS). Everything else installs with a
  single documented command or a setup `.bat`.
- Offline after setup: fonts, the PDF browser engine and Ghostscript are stored locally;
  no Google Fonts or CDN requests at run time.
- Server listens on `127.0.0.1` only.
- The designs are Putri's product. The GitHub repository
  `putriandyoga/printable-invitation` is **public** today; it should be made
  private before selling (owner's action, flagged to her).

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Browser-only pages, opened from disk; projects in browser storage, PDFs via the print dialog | Nothing to install, but print-dialog settings must be right every time, and clearing the browser can wipe projects |
| **B** | **Small local app: a Node.js server on the computer, used in the browser; projects as files; PDFs made by a headless browser at exact size** | **Reliable one-click PDFs and durable project files; needs Node.js installed once and the app started before use** |
| C | Desktop app (Electron or similar) | Same features as B plus heavy packaging work; only worth it if the studio itself were sold |

**Chosen: B** (owner's choice). Reasons: she sells printed products, so every
PDF must be right; customer orders should be kept as files.

## Decided by the owner

- Product first; her own wedding stationery is mostly done.
- Couples do things themselves on website 2 (later); printables are made
  only by Putri, who prints and delivers the physical items.
- Two separate websites: offline print studio now; online couple site later.
- Themes are full, distinct designs (option B), sharing one skeleton.
- Local app (approach B), on Windows.
- **Ceremonies:** customers may have different weddings (akad nikah, church
  blessing, Hindu ceremony, resepsi only, three or more events). The project
  holds a flexible list of events. In v1 the Sunflower pieces support
  **akad + resepsi** and **resepsi only**; other combinations come later,
  piece by piece.
- **Language and wording:** each project chooses a language (Indonesian or
  English) for dates and labels. Longer texts (guest-book questions, prompts,
  date-night ideas, vows, quotes, apology lines) are filled in by the theme
  as defaults and can be edited per couple.
- **Print files:** the same kind of PDF as the current F4 export (RGB, exact
  paper size), plus an optional **3 mm bleed** for pieces cut at the print
  shop, plus an optional **CMYK** export.

## How it works

### Screens

```
┌ Print studio ─────────────────────────────────────┐
│ Couple:  Putri & Yoga ▾   [+ New couple]          │
├──────────────┬────────────────────────────────────┤
│ Details      │  Preview of the selected piece     │
│ Theme        │  (sheets as they will print)       │
│ Pieces ☑     │                                    │
│  piece opts  │                                    │
│ Paper  F4 ▾  │         [Export PDF]               │
└──────────────┴────────────────────────────────────┘
```

1. **Couples list**: create, open, duplicate (to start from a similar order),
   archive.
2. **New couple starts with the theme.** The first step is a gallery of
   themes, each shown with its invitation and a few pieces on its own paper.
   The chosen theme applies to **every piece** in the project, so an order is
   always one matching set. The theme can be changed later; details carry
   over, and pieces the new theme doesn't have are flagged.
3. **Project**: shared details form; theme; list of pieces with a tick for
   "in this order"; selecting a piece shows its preview and its own options
   (paper, quantity, piece-specific text).
4. **Export**: one PDF per piece, or one combined PDF for the order, saved in
   the project's folder and opened in Explorer.

### Shared details (the skeleton every theme reads)

One project file holds everything about the couple. Starting fields, taken
from what the current pages use:

- language: `id` or `en`; drives date-in-words, labels and default texts
- bride and groom: short name, full name, title, parents' line, relation
  ("Putri sulung dari…"), Instagram handle (optional)
- events: an ordered list; each event has a type (akad, pemberkatan,
  ceremony, resepsi, other), a display name, date, start and end time,
  venue name, address, map link and location QR image. Religious elements
  (e.g. the bismillah on the keepsake props) are switched on per project,
  not hard-coded
- RSVP-by date
- families / greeting lines used on the banner
- order of the day, menu, promises, quote, love-story entries
- photos (stored in the project folder)
- per-piece content that only one piece uses (e.g. voting-poster questions,
  guest-book prompts, wish-card wording), kept under that piece's key. The
  theme supplies the defaults in both languages; the project stores only
  what the couple changed, so improving a theme's default text reaches every
  project that didn't change it

Pieces may only read the project; they never write to it.

### Themes and pieces

- A theme is a folder: `themes/<theme-id>/` with a manifest (name, preview
  image, fonts, list of pieces) and one module per piece.
- A piece declares which event combinations it supports (v1: akad +
  resepsi, resepsi only). The studio warns when a project's events don't
  fit a selected piece instead of printing something wrong.
- A piece declares: its name, which paper sizes and layouts it supports
  (e.g. A4 2-up, F4 2-up, A5 1-up for the invitation; banner size in cm),
  which project fields it uses, its own options, and a render function that
  turns project + options into printable pages.
- Themes may reuse a piece module from another theme.
- A theme declares its **paper stock** (colour and finish, e.g. Sunflower:
  ivory and mahogany card; Garden: white). The preview draws the paper in
  that colour, and the export notes which stock each piece needs, because a
  printer can't print white: in a mostly-white theme, the paper itself is the
  white.
- Shared helpers (date-in-words in Indonesian and English, text fitting,
  sheet imposition/n-up with cut lines, duplex flipping) live in the
  skeleton, not in a theme.

### Sunflower Romance pieces (v1)

Each current page becomes one piece, keeping its look and print options:

| Piece | Source page today |
|---|---|
| Physical invitation (folded, 2 sides) | `aa-undangan-bigger.html` |
| Invitation, alternate design | `invitation-v1.html` |
| Date night / wish jar cards | `date-night-cards.html` |
| Guest book: journal, minimalist, new, prompts, sign-in, table | `guest-book-*.html` (6) |
| Keepsake props, and gold variant | `keepsake-props.html`, `keepsake-props-gold.html` |
| Keepsake collection (20 pieces + envelope liner, seals) | `collection/keepsake-print.html` |
| Voting poster | `voting-poster.html` |
| Welcome banner | `wedding-banner-final.html` |
| Wish cards | `wish-cards.html` |

The root pages are the source of truth for the printed design (the copies in
`update/` changed only the on-screen control panels).

### Second theme: Garden (planned)

The second theme, from the owner:

- **Garden**, pink and green.
- **Mostly white**, printed on **white paper**; pink and green are accents,
  not backgrounds.
- A full, distinct design set like Sunflower (option B), not a recolour.

Design notes for whoever designs it (designer's suggestions):

- Bright white matte card (250–350 gsm) keeps the white clean; ivory or
  natural-white paper would warm it and dull the pinks.
- Fine botanical line work and light washes print reliably on white; large
  solid pink areas are where CMYK shifts show most, so keep them small or
  proof them.

### Projects on disk

```
studio-data/
  projects/
    putri-yoga/
      project.json     details, theme, pieces in order, per-piece options
      photos/          uploaded images
      exports/         PDFs, named by piece and date
```

`studio-data/` sits outside the code folder so updating the studio never
touches customer files, and it is easy to back up by copying one folder.

### PDF export

A headless Chromium (Playwright, already used for the F4 export) loads the
piece's print view and saves a PDF at the exact paper size with backgrounds
on. Fonts are local files, so the PDF matches the preview.

Export options, per export:

- **Standard (RGB):** as the current F4 export. Default.
- **Bleed 3 mm:** the page grows by 3 mm on each side and the piece's
  background extends into it, with crop marks outside the trim. Pieces
  declare how their background extends (most fill a plain colour; the banner
  already has bleed).
- **CMYK:** the finished PDF is converted to CMYK with Ghostscript, installed
  locally by the setup script so it works offline. On-screen colours can't
  show the CMYK shift, so the studio says so next to the option and keeps
  the RGB file alongside. Mahogany and sunflower gold should be checked on a
  printed proof from the shop before a large run.

## Success

- New couple → details entered → every Sunflower piece exported as PDF in
  a few minutes, with no file editing.
- The same project switched to English, and to resepsi only, still prints
  every supporting piece without manual edits.
- For Putri & Yoga's details, each piece's PDF matches what the current page
  prints today (checked by comparing rendered pages).
- Close the studio, reopen next week: the project, photos and options are all
  there.

## Left to the builder

- Server framework and front-end approach (no build step preferred, to stay
  close to the current hand-written pages).
- Exact project-file schema and how per-piece content is structured.
- How each existing page is ported into a piece module (rewrite vs. wrap).
- Setup and start scripts for Windows.
- How previews are rendered on screen (live DOM vs. image).
- Which Ghostscript settings and ICC profile to use for CMYK (a common
  coated profile such as FOGRA39 unless the print shop names one).

## Calls made by the designer (check these)

- Couple data lives in `studio-data/`, separate from the code.
- Pieces only read the project; they never change it.
- Project files store only the text a couple changed, not copies of the
  theme's defaults.
- The studio warns rather than prints when a piece doesn't support a
  project's events or language.
- The RGB PDF is always kept next to a CMYK one.
