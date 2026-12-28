# Next.js print studio: design

Date: 2026-12-28. Owner: Putri (admin, sole user). Status: approved in conversation ("Yes please do it … I agree with all your suggestion").

## Intent

Putri runs a small business selling wedding stationery: printable PDF templates, or the printed items themselves. She needs one admin-only web app where she:

1. picks a theme;
2. types a couple's details **once**;
3. gets every piece of that theme drawn from those details: invitation, guest book, brochure (rundown/programme), banner, cards and keepsakes, with the couple's pre-wedding photos where a piece has a photo spot;
4. exports print-ready PDFs (RGB, plus CMYK for print shops);
5. can reopen any couple later, because each couple is saved as JSON.

It must be built on the same stack and conventions as her other project, `putrinabella/cmhb-hris`, so the code is familiar and easy to maintain. It runs locally first; hosting may come later.

## Goals

- One Next.js app: the UI and the back end (Route Handlers and server modules) together.
- At least **10 themes** at launch. Sunflower (already built) plus 9 new ones.
- Theme first, data once: every piece of every theme reads the same couple record.
- Pre-wedding photo upload. Pieces with a photo spot let her choose a photo.
- Friendly UI and UX for a non-developer admin: a clear flow, live previews, plain wording, no dead ends.
- An admin guide book, in the repo and readable inside the app.
- Each couple is saved as `project.json`, can be exported and imported as a JSON file, and is easy to back up.

## Non-goals

- No customer accounts, payments, storefront or public pages.
- No multi-user or roles. An optional single admin password for later hosting is noted, not built (see Later).
- No visual drag-and-drop editor. Pieces are designed in code; she edits data, texts and options.

## Anti-goals (a failure even if it works)

- The Sunflower prints change. The ported pieces must keep their pixel-parity tests against the source pages.
- Themes that are just colour swaps of one card. Each theme needs its own ornament art, type pairing and character.
- Couple data that has to be typed twice, or per piece.
- Losing a couple's data: saves must be atomic, keep a `.bak`, and never silently drop fields.

## Constraints

- **Stack copied from cmhb-hris:**
  - Next.js 16 (App Router), React 19, TypeScript;
  - Tailwind 4 + daisyUI 5, lucide-react icons, framer-motion used sparingly;
  - TanStack Query for server state, zustand for UI state, axios services layer (`src/services/api`, `createCrudService`);
  - Vitest + Testing Library;
  - Bun for scripts; ESLint with `eslint-config-next`.
- **Folder layout like cmhb-hris:** `src/app` (routes and `api/`), `src/components`, `src/hooks`, `src/services`, `src/server`, `src/constants`, `docs/`.
- **PDF export needs Playwright Chromium and, for CMYK, Ghostscript on the machine.** This rules out serverless hosts; local or a small VPS is fine. Route handlers that export run on the Node runtime.
- **Lives in the existing repo** `putriandyoga/printable-invitation`, in a new top-level folder `studio-next/`. The old `studio/` stays until the new one is proven, then it can be retired.
- **Windows first:** `setup.bat` / `start.bat` like the old studio, and the README explains Bun/Node install.

## Approaches considered

1. **Wrap the old studio** (Next.js UI calling the existing Node server). Least work, but two servers and two code styles, against "the code I know".
2. **Port everything into Next.js, with the render engine kept as plain JS modules** (chosen). The engine (`render(ctx) -> {pages, warnings}`, SVG/HTML pages, `fit(root)`, flora, text and dates helpers) and the 13 Sunflower pieces move into `studio-next/src/engine` almost verbatim, with `allowJs`, so parity holds. New code (UI, server, services, new themes' shared pieces) is TypeScript. One app, one server, and the proven drawing code is kept.
3. **Rewrite every piece in TSX/React components.** Cleanest types, but it means redrawing thousands of lines of geometry and losing parity with the design-truth pages. Rejected.

## The design

### Data (one record per couple)

- Stored at `DATA_DIR/projects/<id>/project.json` (`DATA_DIR` env, default `studio-data` next to the app), with `photos/` and `exports/` beside it.
- Same shape as the old studio's project, already normalized by `shared/project.js`: couple (bride and groom, each with full name, nickname, title, father, mother, relation), events (akad/resepsi with date, times, venue, address, map, qr), families, religious `{bismillah, islamic}`, language id/en, texts overrides, per-piece options, photos.
- New fields:
  - `theme` (chosen first, changeable later);
  - `photos[]` entries gain `role`: `prewedding | other`;
  - `pieces[]` lists the pieces she ticked for this order, with options.
- **Writes:** atomic write via temp file and rename, keeping `project.json.bak`. An optimistic `updatedAt` check returns 409 on conflict; a missing `updatedAt` is treated as legacy and allowed.
- **Import:** an Import button accepts a `.json` (or a `.zip` with photos) and creates a project. Existing old-studio projects in `studio-data/projects` keep working, since the shape and location are the same.
- **Export:** an "Download data" button gives the couple's JSON (or a zip with photos).

### Themes

A theme is a folder `src/themes/<id>/` with:
- `theme.ts`: name, description, palette, fonts, the pieces list, and a preview image;
- `fonts.css` plus font files (offline);
- `texts.ts` (id/en);
- an `art` module (ornaments drawn in SVG code, all original).

There are two kinds:
- **Sunflower:** its 13 bespoke ported pieces, unchanged.
- **The 9 new themes:** these use a shared, theme-aware **core piece set** in `src/engine/core-pieces/`. Each core piece lays out text and photo slots and asks the theme's art module for ornaments (corner, frame, divider, motif, monogram badge, pattern fill) and tokens (palette, fonts, card style: arch, scallop, rectangle, ticket). So a theme is art plus tokens plus layout variants, not a copy of every piece, and adding a theme later is one folder.

**Core piece set** (every new theme gets all of these):
1. Invitation, flat card front and back, with an optional pre-wedding photo on the front.
2. Save the date, with an optional photo.
3. Event brochure ("brosur"): a tri-fold with rundown, venue, map/QR, families and a pre-wedding photo panel.
4. Guest book: cover and inside pages, in the styles lined, prompts and sign-in.
5. Wish cards: A6, 4 per A4.
6. Welcome banner, with its own size and bleed, and an optional photo.
7. Thank-you card, with an optional photo.
8. Table number cards (count option).
9. Menu card.
10. Favor tags, 12 per A4.
11. Pre-wedding photo prints: polaroid and framed-print layouts.

**The 10 themes:**

| # | Theme | Character |
|---|-------|-----------|
| 1 | Sunflower | existing, mahogany and sunflower gold |
| 2 | Kawung Heritage | Javanese batik sogan browns with a kawung pattern and gunungan motif |
| 3 | Eucalyptus Sage | greenery line-art, sage and cream, airy minimal |
| 4 | Dusty Rose Peony | blush peonies, rose-gold accents, romantic serif |
| 5 | Midnight Deco | navy and gold Art Deco fans and geometric frames |
| 6 | Terracotta Boho | pampas grass, arches, terracotta and sand |
| 7 | Ivory Script | typographic minimal: ivory, black, hairline frames, monogram |
| 8 | Hydrangea Blue | dusty-blue watercolour-style hydrangea and silver |
| 9 | Tropical Bali | monstera and frangipani, deep green and warm white |
| 10 | Emerald Arabesque | Islamic geometric star pattern, emerald and gold |

### Screens (the admin's flow)

- **Couples** (home): search, recent couples as cards (theme thumbnail, names, date), "New couple", Import.
- **New couple wizard:**
  - Step 1, **pick a theme**: a gallery of 10 theme cards, each with a preview and a "see all pieces" sample.
  - Step 2, **the couple's details**: one form in sections (couple, parents, events, families, religious, language).
  - Step 3, **photos**: upload pre-wedding photos, plus QR and map.

  Then the couple's page opens.
- **Couple page:** a tabbed layout like cmhb-hris's `Tabs` and `PageLayout`:
  - **Details:** the same form as the wizard, autosaved, with a "Saved" indicator.
  - **Photos:** a grid with remove, role and order controls.
  - **Pieces:** every piece of the theme with a live preview. She ticks the ones in this order and opens a piece to set its options (paper, style, photo choice, counts) beside a big live preview.
  - **Texts:** override any wording per language, with reset to default.
  - **Export:** a "check before printing" list (warnings), RGB/CMYK and bleed choices, "Export all ticked" or one piece, and a list of files with Open/Download.
- **Themes:** browse all themes and their pieces with the sample couple.
- **Guide:** the admin guide rendered in the app.
- **Settings:** data folder location (read-only display), Ghostscript status, default paper and bleed.

UI language is English, like the old studio. The UI uses daisyUI components themed in a calm neutral palette, so the stationery is the colour on screen. Keyboard focus is visible, layouts are responsive down to tablet, and every empty state says what to do next.

### Back end (inside Next.js)

- `src/server/`: the project store (moved from `studio/server/projects.js`), the export runner (Playwright PDF plus Ghostscript CMYK, moved from `studio/server/export.js` and `ghostscript.js`), the theme registry and paths.
- `src/app/api/`: Route Handlers:
  - `projects` CRUD;
  - `projects/[id]/photos` upload and remove;
  - `projects/[id]/export`;
  - `projects/[id]/files`;
  - `themes`;
  - `import` and export of the data file;
  - `assets` serving photos and fonts.
- **Rendering for preview:** a client component renders pages from the engine directly. The engine is pure JS; HTML pages go into shadow roots, as now, and `fit(root)` runs in the browser.
- **Rendering for print:** a print route `/print/[id]/[piece]` that Playwright opens, as the old `print.html` did.

### Testing

- **Vitest** for the engine helpers, the store, services and components.
- **Playwright parity tests** ported from `studio/test/parity.js`: every Sunflower piece stays within its current limit against the source pages.
- Each new theme gets a render smoke test of every core piece:
  - every page renders without errors;
  - there is no text overflow under the long-name fixture;
  - all strings are escaped;
  - the English render has no Indonesian words.

  A reviewed screenshot sheet is saved per theme.

### Guide book

`studio-next/docs/guide/` in Markdown: setup, daily start, making an order step by step, photos, pieces and options, printing (actual size, bleed, CMYK), backups and import/export, adding a theme later, and troubleshooting. It is also shown on the in-app Guide page.

## Left to the builder

- Exact component breakdown, and file names inside the cmhb-hris layout.
- Exact layout geometry of the core pieces per theme, within the theme's character above.
- How the old-studio tests map to Vitest versus a Playwright runner.

## Later (not now)

- An optional `ADMIN_PASSWORD` login for hosting.
- Storage behind an interface, so a database or S3 could replace the folder.
- Retiring the old `studio/`.

## Calls made (Claude's, under the owner's blanket approval)

- The app lives in `studio-next/` in this repo, on branch `prod/dash`, the branch she approved pushes to.
- The engine stays JS (with `allowJs`) for parity; everything new is TS.
- New themes share one core piece set driven by theme art and tokens.
- The theme list and names in the table above.
- UI in English.
- Plan 2's unfinished Task 14 (remove-photo, legacy save, orphan folder cleanup, README) is folded into this design: the store and the guide here cover it.

## Builder-check answers (Claude's calls; the owner asked not to be asked)

### 1. Print sizes for the core pieces

The default bleed is the studio bleed (3 mm). Sheets with several pieces get cut marks, as Sunflower's do.

| Kind | Finished size | Sheet |
|------|---------------|-------|
| invitation | 148 × 210 mm card, front and back | 2-up on A4 landscape (also F4), duplex on the short edge |
| save-the-date | A6, 105 × 148 mm | 4-up on A4 |
| brochure | A4 landscape tri-fold, three 99 × 210 mm panels | outside and inside pages, duplex on the short edge |
| guest-book | A4 landscape pages | cover, then inside pages in the styles lined, prompts and sign-in, with a pages count |
| wish-cards | A6 | 4-up on A4 landscape |
| welcome-banner | 75 × 100 cm default, width and height options, 5 mm own bleed | like Sunflower's |
| thank-you | A6 | 4-up on A4 |
| table-numbers | A6 standing card, count option | 4-up on A4 |
| menu | 99 × 210 mm | 3-up on A4 landscape |
| favor-tags | 50 × 80 mm with a hole mark | 12 per A4 (4 × 3) |
| photo-prints | polaroid 88 × 107 mm, 4 per A4; framed print on A5 | |

### 2. One piece-id scheme

- Every piece declares a `kind`, one of the 11 above.
- Sunflower's bespoke pieces declare the kinds they cover:
  - invitation-flat → invitation;
  - guest-book → guest-book;
  - wish-cards → wish-cards;
  - welcome-banner → welcome-banner.
- Sunflower's extra pieces (folded invitation, date-night, voting poster, keepsake props, keepsake set) are `kind: "extra"`.
- Sunflower also gets the core pieces for the kinds it lacks, through a Sunflower art module built on its `flora.js`. So all 10 themes offer all 11 kinds.
- **Switching theme:** ticked pieces map by kind. Options carry over where the option id exists and the value is valid; otherwise they reset to defaults. A ticked piece with no match is unticked and named in a notice, and nothing is deleted silently.

### 3. Sunflower stays unchanged

The 13 ported pieces keep parity and get no new photo spots. Sunflower's photo spots come from its core pieces (save-the-date, brochure, thank-you, photo-prints, banner photo option) and from the keepsake props, which already take photos.

### 4. Fonts and art quality

- **Fonts:** only open-licence fonts (SIL OFL, from Google Fonts), bundled offline, with each licence file kept in the theme folder. This is safe for commercial sale.
- **Art style:** refined line or engraved illustration drawn as SVG paths. Hydrangea and peony use soft layered translucent shapes, not a fake raster watercolour.
- **Quality bar, per theme:** a design review of a screenshot sheet of every piece, checking that:
  - nothing is clipped;
  - text is at least 7 pt and legible on its background;
  - the composition is balanced;
  - ornaments are consistent across pieces and do not read as clip art.

  Failing items get fixed before the theme is called done.

### 5. Religion and language

- The existing `religious {bismillah, islamic}` switches apply to every theme. Both are off for a new couple, and the neutral wording prints by default.
- Emerald Arabesque only *suggests* turning them on, with a hint in the wizard.
- Every theme writes id and en texts.
- No Hijri or Javanese calendar dates.

### 6. Old studio data

- `studio-next` reads the same folder as the old studio, in place. `DATA_DIR` defaults to `../studio-data`, the old location.
- Old projects without `theme` load as Sunflower. Their pieces are derived from the old per-piece options.
- The store keeps atomic writes, `.bak` and the 409 `updatedAt` check, so using both apps is safe. The guide still says to use one at a time.

### 7. Where tests run

Tests run on Linux in development (Chromium and Ghostscript `gs` are present) and on her Windows machine. Ghostscript is detected as `gswin64c`, `gswin32c` or `gs`, as in the old studio. The Sunflower parity limits stay as Plan 2 set them. Scripts:
- `bun run test`: Vitest;
- `bun run test:print`: the Playwright parity and smoke tests.

### 8. Photos

- **Uploads:** JPEG, PNG or WebP, up to 25 MB each. The original is stored, plus a 1600 px preview made with `sharp`.
- **Print and preview:** print uses the original; the screen preview uses the small copy.
- **Low-resolution warning:** a photo whose effective resolution in its slot is below 200 dpi appears in "check before printing".
- **Limits:** no limit on the number of couples or photos.
