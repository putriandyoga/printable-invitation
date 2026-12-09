# Sunflower pieces (Plan 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every remaining Sunflower printable page becomes a studio piece in Indonesian and English. For Putri & Yoga's details, each piece prints what its source page prints today.

**Architecture:**
- The piece contract gains HTML pages. Each one is drawn inside its own shadow root, so a page's CSS and SVG ids can't leak into another page.
- That lets each source page be **wrapped, not redrawn**:
  - its print CSS is copied as it is;
  - its markup and its JavaScript builders become pure string functions;
  - a small optional `fit(root)` hook, run only in the browser, does the text fitting the pages do today.
- Parity tests compare each piece's PDF with the PDF its source page prints.

**Tech Stack:** Node 22 ES modules and `node:test`. Playwright 1.63 Chromium. pypdfium2 for the parity tests, which skip when it is missing (ruling R7 from Plan 1). Local woff2 fonts.

**Spec:** `docs/superpowers/specs/2026-12-09-print-studio-design.md`. Plan 1 is `docs/superpowers/plans/2026-12-09-print-studio-core.md`; its Shared contracts still hold, with the additions below.

**Page inventory:** `docs/superpowers/plans/2026-12-10-sunflower-pieces-inventory.md`. It covers each source page: what it prints, its settings and defaults, the couple data it uses, its texts, fonts and event assumptions. Implementers read the section for their page.

## Global Constraints

- **Everything from Plan 1 holds:**
  - studio code in `studio/`;
  - served only on 127.0.0.1;
  - fully offline at run time, with local woff2 fonts only (no Google Fonts and no CDN);
  - plain ES modules with no bundler;
  - 3 mm bleed with a 5 mm slug;
  - sentence-case UI copy;
  - warn rather than print when a piece doesn't support the project;
  - event combinations `akad+resepsi` and `resepsi`.
- **Piece, art and text modules are pure.** They import nothing from the DOM or Node, and render runs in Node tests. The only browser code is a piece's optional `fit(root)`, which is called by `print.js` alone.
- **Every couple-entered or text-entered string goes through `esc()` before it is put into SVG or HTML.** HTML pages are inserted with `innerHTML` into a shadow root.
- **The source pages are the design truth.** Copy their print CSS, geometry and numbers as they are. Do not restyle anything; Plan 3 is where new design happens.
- **Every new piece supports `langs: ["id", "en"]`.**
  - Indonesian texts reproduce the source page's wording exactly, mixed language included (for example the guest book cover "Guest Book" with Indonesian inside pages).
  - English texts translate every Indonesian line.
  - Religious lines (bismillah, salam, InsyaAllah, Allah SWT, the Quran verse, Alhamdulillah) are shown only when the project turns them on.
- **Names and dates are never hard-coded.** "Putri", "Yoga", "PUTRI", "17 JANUARI 2027", the seed `17012027` and the "Putri / Yoga / Dua-duanya" checkbox row all come from the project.
- **Commits end with exactly:**
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01FtEVUJVV1kzdJSAvLQYZiD
  ```

## Shared contracts (additions to Plan 1)

**Project fields.** These are new. `normalizeProject` fills them with these defaults for old files, and `schema` stays `1`.

```js
Person = { short, full, title, father, mother, relation, nickname, nicknamePrefix, instagram }
  // `parents` (Plan 1) is migrated: if father and mother are both empty, father = parents. Then parents is dropped.
project.families = []            // "Turut mengundang" lines, in order
project.religious = { bismillah: false, islamic: false }   // islamic: salam, InsyaAllah, Allah SWT, verse, Alhamdulillah, SAH!
event.map = ""                   // photo file name of a venue map image, like event.qr
```

`PERSONAL_TEXTS` and the duplicate reset (Plan 1 ruling I4) now also clear `nickname`, `nicknamePrefix`, `families` and `event.map`.

**HTML pages.** A page is either `{ w, h, svg, bleedColor? }` (Plan 1) or `{ w, h, html, bleedColor? }`.
- A piece may export `css: string`. It is prepended to every HTML page of that piece.
- A piece may export `fit(root: ShadowRoot)`, which is synchronous. `print.js` calls it once per HTML page, after fonts load and before `settle`.
- `frame(page, {bleed})` handles both kinds of page. For an HTML page with bleed it returns
  `{ w: w+16, h: h+16, html: <bleed box with crop-mark svg + the page positioned at 8 mm> }`.

**Text templates.** `shared/text.js` exports `fill(template: string, vars: object) -> string`. It replaces `{name}` and leaves unknown names as they are.
- The vars come from `textVars(project, lang)`:
  - `bride`, `groom`: the short names as typed;
  - `BRIDE`, `GROOM`: the same in upper case;
  - `brideFull`, `groomFull`;
  - `date`, `dateId`, `dateEn`: the long date;
  - `DATE`, `DATE_ID`, `DATE_EN`: the long date in upper case;
  - `dayDate`: for example "Minggu, 17 Januari 2027";
  - `dots`: for example "17 · 01 · 2027";
  - `initials`: for example "P & Y".
- `fill` runs on the raw text. The result is escaped when it is inserted.

**Per-piece texts.** Keys are prefixed with the piece id and a dot (for example `wishCards.questions`), held in `texts.js` under `id` and `en`, and listed in the piece's `textKeys`. The project texts editor already shows any key in `textKeys`.

**Parity helper.** `studio/test/parity.js` provides:

```js
// Renders the reference page to PDF the way the owner prints it (print media, preferCSSPageSize, background on).
// Google Fonts requests go to the theme's local fonts; every other external request is aborted.
// setup(page) runs before printing: it sets the page's own inputs, e.g. the number of sheets.
referencePdf(file: string /* repo-relative */, { setup?: async (page) => void }) -> Buffer
studioPdf(srv, projectId, { pieceId, paper, options }) -> Buffer
comparePdfs(a: Buffer, b: Buffer, { dpi = 100, maxDiff = 0.01 }) -> { pages: [n, n], worst: number }
  // python3 + pypdfium2; the test skips with a message when they are missing
putriYoga(overrides?) -> project   // the full Putri & Yoga fixture, values from the inventory, lang "id"
```

## Review Focus

1. **HTML injection through couple data.** A name such as `<img src=x onerror=alert(1)>` or `A & B "C"` must print as text on every HTML piece. Pinned in Task 2, with a test per piece in every piece task.
2. **Long names and titles.** For example "Muhammad Yoga Adha Pratama, S.Kom" with long parents' names. They must shrink or wrap inside their box and never spill past the frame or onto the bouquets. Pinned in Task 2 (`fit` contract) and in Tasks 9 and 10 (fixture with long names; the test asserts no fitted element overflows its box).
3. **A resepsi-only project.**
   - No "Akad" label, time or heading may appear.
   - Two-column time blocks collapse to one centred block.
   - Pinned in every piece task that shows times (Tasks 9, 10, 11 and 12).
4. **Missing optional data must not print empty labels.** Examples:
   - no parents (no "Bapak  dan Ibu ");
   - no families (the families block is dropped);
   - no map or QR (the location card keeps the address only);
   - no nickname.
   - Pinned in Tasks 1, 9, 10 and 11.
5. **An English project prints no Indonesian.** Each piece task asserts that none of these words appear in its English pages: `Dari`, `Alamat`, `Ucapan`, `Siapa`, `Kepada`, `Januari`, `Minggu`, `Selesai`, `Turut`. The Indonesian parity run checks the other direction.

---

### Task 1: Project fields and details form

**Files:**
- Modify: `studio/shared/project.js` (person, event, `defaultProject`, `normalizeProject`, `PERSONAL_TEXTS`)
- Modify: `studio/server/projects.js` (duplicate reset)
- Modify: `studio/web/project/details.js`, `studio/web/project.css`
- Test: `studio/test/project.test.js`, `studio/test/projects-store.test.js`, `studio/test/ui-project.test.js`

**Interfaces:**
- Produces: the project fields in Shared contracts. Every piece task reads them.

- [ ] **Step 1: Write the failing tests**
  - `normalizeProject` migrates `{parents: "Bapak Samsi"}` to `{father: "Bapak Samsi", mother: ""}` and drops `parents`. It fills `nickname: ""`, `nicknamePrefix: ""`, `families: []`, `religious.islamic: false` and `event.map: ""` on a Plan 1 file.
  - Duplicate clears `nickname`, `families` and `events[*].map`.
  - UI test:
    - the details form has fields for father, mother, nickname and "Nickname intro (e.g. biasa disapa)";
    - a families list that adds and removes lines;
    - a religious section with checkboxes "Bismillah" and "Islamic greetings and verse";
    - a per-event "Venue map image" upload that stores the file name in `event.map` (same flow as the QR upload);
    - saving and reloading keeps all of these.
- [ ] **Step 2:** Run `cd studio && node --test test/project.test.js test/projects-store.test.js test/ui-project.test.js`. Expected: FAIL on the new assertions.
- [ ] **Step 3:** Implement. Map and QR uploads must not join `project.photos` (fixes Plan 1 parked item "QR upload lands in photos").
- [ ] **Step 4:** Run the same command. Expected: PASS, and the full suite passes.
- [ ] **Step 5:** Commit `feat(studio): parents, nicknames, families, map image and religious options`.

### Task 2: HTML pages, `fit` hook, text templates and parity helper

**Files:**
- Modify: `studio/shared/page.js` (`frame` for HTML pages)
- Modify: `studio/web/print.js` (`renderInto`: shadow root per HTML page, `fit`, `settle` looks inside shadow roots)
- Create: `studio/shared/text.js` (`fill`, `textVars`)
- Create: `studio/test/parity.js`
- Modify: `studio/test/export.test.js` (keepsake parity moves onto `parity.js`)
- Test: `studio/test/page.test.js`, `studio/test/text.test.js`, `studio/test/html-pages.test.js`
- Fixture: `studio/test/fixtures/themes/mini/pieces/html-card.js` (an HTML piece with `css` and `fit`)

**Interfaces:**
- Produces: the HTML page form, `css`, `fit(root)`, `frame` for HTML, `fill`, `textVars` and `parity.js`, all as described in Shared contracts.

- [ ] **Step 1: Write the failing tests**
  - `page.test.js`: `frame({w:100,h:50,html:"<p>x</p>"},{bleed:true})` returns `w === 116`, `h === 66`, its html contains the crop-mark svg, and the page box sits at `left:8mm; top:8mm`. Without bleed the page is returned unchanged.
  - `text.test.js`:
    - `fill("Untuk {bride} & {groom}", vars)` gives `"Untuk Putri & Yoga"`;
    - an unknown `{x}` is left as it is;
    - `textVars` gives `DATE_ID === "17 JANUARI 2027"`, `DATE_EN === "17 JANUARY 2027"`, `dots === "17 · 01 · 2027"` and `dayDate` (id) `=== "Minggu, 17 Januari 2027"` for the date 2027-01-17;
    - with no date, every date var is `""`.
  - `html-pages.test.js`, in Chromium with the mini theme:
    - an HTML piece prints at the page size;
    - its `css` applies only inside its own shadow root, so a `p{color:red}` rule doesn't touch a second page or the app;
    - the same SVG `id` on two pages resolves per page;
    - `fit` runs once per page after fonts are ready;
    - a bride named `<img src=x onerror="window.__xss=1">` prints as text and `window.__xss` stays undefined;
    - an image inside a shadow root that fails to load still gives the warning "A photo didn't load: …";
    - the export PDF of an HTML piece has the right page count and size.
  - `export.test.js`: the keepsake parity test uses `referencePdf`, `studioPdf` and `comparePdfs`, and still gets 0.000% difference.
- [ ] **Step 2:** Run `cd studio && node --test test/page.test.js test/text.test.js test/html-pages.test.js test/export.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - Each page div gets `attachShadow({mode:"open"})` holding `<style>${piece.css||""}</style>${page.html}`.
  - Fonts come from the document's `fonts.css` link, which applies inside shadow roots.
  - Add an `escHtml` export to `shared/text.js` for pieces.
- [ ] **Step 4:** Run the same command. Expected: PASS, and the full suite passes.
- [ ] **Step 5:** Commit `feat(studio): HTML pages, fit hook, text templates and parity helper`.

### Task 3: Sunflower flora module and fonts

**Files:**
- Create: `studio/themes/sunflower/flora.js`
- Modify: `studio/themes/sunflower/fonts.css`, `fonts/` (new woff2 files), `fonts/OFL.txt`
- Test: `studio/test/flora.test.js`

**Interfaces:**
- Produces. All of these are copied from the source pages' shared helpers with the same numbers:
  - `SYMBOLS: string`: `<defs>` with `#sf`, `#dz`, `#leaf`, `#heart`, `#star` and `#bfly`, using the colours of the invitation pages;
  - `bouquet(x, y, S, {sx, sy}) -> string`: the recipe in the inventory's cross-page section;
  - `corners(w, h, S, which)`;
  - `frame(w, h, m) -> string`: the sage double frame with the gold dashed line;
  - `divider(cx, cy, half)`;
  - `names(x, y, size, bride, groom, {amp, ls})`;
  - `seal(cx, cy, R, initials, dots)`;
  - `cutMarks(w, h, cols, rows)`;
  - `bouquetHtml(size: "xxs"|"xs"|"sm"|"md")`: the `div.bq` markup that `fillBouquets()` builds, for the DOM pages.
- The banner's darker sunflower pair is **not** here; the banner keeps its own (Task 8).

- [ ] **Step 1: Write the failing tests**
  - `SYMBOLS` contains `id="sf"`, `id="dz"`, `id="leaf"`, `id="bfly"`, `#F4B731` and `#FFDB3D`.
  - `bouquet(0,0,100)` has 3 leaf `<use>`, 3 `#sf` and 2 `#dz` at the recipe's positions.
  - `names(...)` escapes `<`.
  - Every font family in the inventory's list has an `@font-face` in `fonts.css`:
    - Cormorant Garamond 500/600/700 + italic 500/600;
    - Playfair Display 500/600/700 + italic 500;
    - Dancing Script 500/600/700;
    - DM Sans 400/500/600/700;
    - Caveat 500/700;
    - Amiri 400/700, with an Arabic subset;
    - Bodoni Moda 400/500 + italic;
    - Jost 300/400.
  - Each referenced woff2 file exists and the folder needs no network.
- [ ] **Step 2:** Run `node --test test/flora.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement. Download the font files once from Google Fonts (all SIL OFL) and note each family in `OFL.txt`. Copy the helper bodies from `date-night-cards.html` and translate them to string returns.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(sunflower): shared flora helpers and the source pages' fonts`.

### Task 4: Wish cards piece

**Files:**
- Create: `studio/themes/sunflower/pieces/wish-cards.js`
- Modify: `studio/themes/sunflower/texts.js` (`wishCards.*` in id and en), `theme.json` (`pieces`)
- Test: `studio/test/wish-cards.test.js`

**Interfaces:**
- Consumes: Tasks 2 and 3.
- Produces:
  - piece `wish-cards`: papers `[{id:"a4-landscape", w:297, h:210}]`;
  - options:
    - `sheets` (number, default 45, 1–120);
    - `sign` (bool, true);
  - textKeys `wishCards.signTitle`, `wishCards.signText`, `wishCards.signText2`, `wishCards.questions` (18 items), `wishCards.rows` (row labels) and `wishCards.who` (template `["{bride}", "{groom}", "Dua-duanya"]`);
  - `export function shuffle(list, seed: number) -> list`: the source page's LCG;
  - the seed is the date as `DDMMYYYY`.

- [ ] **Step 1: Write the failing tests**
  - Render with `putriYoga()`. With the default options there are 46 pages (sign + 45). With `sign:false` and `sheets:2` there are 2 pages.
  - The order of the 18 questions on sheet 1 equals the source page's order for seed `17012027`.
  - The English render contains none of the Review Focus 5 words.
  - A `<b>` bride prints escaped.
  - Parity: `referencePdf("wish-cards.html", {setup: set #pgs=3})` against `studioPdf(... {sheets:3})` gives `worst <= 0.01`.
- [ ] **Step 2:** Run `node --test test/wish-cards.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement. The cards stay SVG art with the HTML writing rows over them, as in the source; use one HTML page per sheet.
- [ ] **Step 4:** Run the same command. Expected: PASS, and the full suite passes.
- [ ] **Step 5:** Commit `feat(sunflower): wish cards piece`.

### Task 5: Date night cards piece

Same shape as Task 4. The source is `date-night-cards.html`.
- **Options:**
  - `sheets` (default 20);
  - `sign` (true);
  - `labels` (true): the sheet of 4 round jar labels.
- **Text keys:** `dateNight.title`, `dateNight.signLines`, `dateNight.examples`, `dateNight.cardTitle` (`"Untuk {bride} & {groom}"`), `dateNight.labelTitle`, `dateNight.labelSub`, `dateNight.rows`.
- **Page count:** the default render has 22 pages (sign + labels + 20).
- **Parity:** `#pgs=2`, both checkboxes on, so 4 pages; `worst <= 0.01`.
- **Tests:** the English and escaping tests as in Task 4.
- **Commit:** `feat(sunflower): date night cards piece`.

### Task 6: Guest book piece: engine and the card styles

**Files:**
- Create: `studio/themes/sunflower/pieces/guest-book.js`
- Create: `studio/themes/sunflower/pieces/guest-book/inside.js` (one function per style)
- Modify: `texts.js` (`guestBook.*`), `theme.json`
- Test: `studio/test/guest-book.test.js`

**Interfaces:**
- Produces:
  - piece `guest-book`, paper `a4-landscape`;
  - options:
    - `style`: choice `new | minimalist | journal | prompts | signin | table`, default `new`;
    - `pages`: number of inside pages, default per style 10/10/10/15/10/10;
    - `cols`, `rows`, `gap`: card styles only, defaults 3/3/4, and prompts 3/2/4;
    - `book`: book number on the cover for signin and table, default 1, 0 hides it;
  - textKeys:
    - `guestBook.title`, `tagline`, `thanks`, `insideThanks`;
    - `cardTitle`, `fromLabel`, `originLabel`;
    - `journalHint`, `tableHeads`;
    - `guestBook.questions`, the same list as `wishCards.questions`.
- The piece's option list shows `cols/rows/gap` with the note "Card styles only". The UI may show every option; the piece ignores what a style doesn't use.

- [ ] **Step 1: Write the failing tests**
  - Each style: page count is cover + pages + back cover.
  - signin numbers continue 1…30 then 31…60 across pages.
  - table has 20 rows per page.
  - prompts' checkbox row reads the couple's names, not "Putri"/"Yoga" literals (test with bride "Sari").
  - English, escaping.
  - Parity for **new, minimalist and journal** against `guest-book-new.html`, `guest-book-minimalist.html` and `guest-book-journal.html`, with `#pgs=2`; `worst <= 0.01` each.
- [ ] **Step 2:** Run `node --test test/guest-book.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement covers, inside header and `sheet()` once, plus `inside.new/minimalist/journal`. Copy each page's inside-block CSS as it is, scoped by a style class on the page.
- [ ] **Step 4:** Run the same command. Expected: PASS for those three styles; the remaining three are added in Task 7.
- [ ] **Step 5:** Commit `feat(sunflower): guest book piece with card and journal styles`.

### Task 7: Guest book: prompts, sign-in and table styles

- **Files:** `guest-book/inside.js` (`prompts`, `signin`, `table`) and the tests.
- **Prompts:** questions shuffled with Task 4's `shuffle` and the date seed, 6 per page.
- **Parity:** against `guest-book-prompts.html`, `guest-book-signin.html` and `guest-book-table.html` with `#pgs=2` (and `#book=1` where the page has it); `worst <= 0.01` each.
- **Commit:** `feat(sunflower): guest book prompt, sign-in and table styles`.

### Task 8: Voting poster and welcome banner

**Files:** `pieces/voting-poster.js`, `pieces/welcome-banner.js`, `texts.js`, `theme.json`, `test/poster-banner.test.js`

**Interfaces:**
- **`voting-poster`:**
  - papers: A4 210×297, A3 297×420 (default) and A2 420×594;
  - the art is drawn at 297×420 and scaled;
  - textKeys `votingPoster.title`, `subtitle`, `questions` (6) and `columns` (`["{bride}", "{groom}"]`);
  - `fit(root)` shrinks question text the way the page's `textLength` code does.
- **`welcome-banner`:**
  - one paper, `{id:"banner"}`, whose `w`/`h` come from options `widthCm` (75), `heightCm` (100) and `bleedMm` (5); the page is trim + 2×bleed;
  - `bleed: "own"`: the export ignores the studio bleed option, and the UI hides it with the note "This banner has its own bleed";
  - textKeys `banner.greeting`, `banner.families`, `banner.relations`;
  - parents come from the couple fields;
  - the banner keeps its own darker sunflower colours (#D9A441 and #F6C945);
  - `fit(root)` applies the `data-max` auto-fit.
- The `papers` contract allows `w`/`h` to be computed by a function: a piece may export `paperFor(options) -> {id,w,h}`, which `renderInto` and the export use when it is present. Add a test for it in this task.

- [ ] **Step 1: Write the failing tests**
  - Poster on A2 is 420×594.
  - Banner 75×100 cm with 5 mm bleed is a 760×1010 mm page.
  - Parents line with an empty mother shows "Bapak Samsi" and no "dan Ibu".
  - Studio bleed is ignored for the banner.
  - English and escaping.
  - Parity: poster A3 against `voting-poster.html` default; banner at default against `wedding-banner-final.html` (`dpi = 20` for the banner); `worst <= 0.01`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(sunflower): voting poster and welcome banner`.

### Task 9: Invitation, flat cards (aa-undangan-bigger)

**Files:**
- Create: `pieces/invitation-flat.js`
- Create: `pieces/invitation/parts.js`: the markup builders shared with Task 10, which are:
  - `people` (names, titles, nickname styles);
  - `families`;
  - `times(events, lang)`;
  - `location(event, assetUrl)`;
  - `greeting(project)` (religious lines);
  - `css`.
- Create: `pieces/invitation/fit.js`: `fitText`, `fitFamilies` and `fitBack`, ported from the page, taking a root.
- Modify: `texts.js` (`invitation.*`), `theme.json`
- Test: `test/invitation-flat.test.js`
- Fixture asset: `studio/test/fixtures/putri-yoga-map.png`, produced by `studio/scripts/make-map-image.mjs`. The script renders the page's `#mapTpl` to PNG at 300 dpi; it is run once and the result is committed.

**Interfaces:**
- Produces:
  - piece `invitation-flat`: papers `a4` (2 cards on A4 landscape), `f4` (330×215, 2 cards centred) and `a5` (1 card); duplex flips on the short edge (`duplex: "short"` on each back page);
  - options:
    - `nicknameStyle`: `sticky | hand | below | inline | hidden`, default `sticky`;
    - `guestLabelNumber`: text;
  - textKeys `invitation.*` for every hard-coded line in the inventory, item 1.3 (these include the salam lines, "Kepada Yth,", the apology line, "dengan", the closing and the `times` templates);
  - time format: the id template is `"{start} - Selesai"` with `start` formatted `"07:00 AM"`; the en template is `"{start} until finish"`;
  - the map image comes from `event.map`, and the location block has no map when it is empty.
- **Religious lines:**
  - "Bismillahirrahmanirrahim" shows when `religious.bismillah` is on;
  - the salam, InsyaAllah, Allah SWT and wassalam lines show when `religious.islamic` is on;
  - when they are off, the page uses the theme's neutral line (`invitation.openingPlain`).

- [ ] **Step 1: Write the failing tests**
  - Fixture `putriYoga({nickname: "Kano-kano", islamic: true, bismillah: true, map: "putri-yoga-map.png"})` against `aa-undangan-bigger.html` on A4 and on F4 (set `#paperTabs` to F4); `worst <= 0.015`. The map is a raster image in the studio, which is why the limit is 1.5% instead of 1%.
  - Resepsi-only: no "Akad" in the html, and the times block has one column.
  - No families: the families heading is absent.
  - No map and no QR: the location card shows venue and address only.
  - Long-name fixture (groom full "Muhammad Yoga Adha Pratama", title "S.Kom", father "Priyo Gunawan Sasmita Wijaya"): after `fit`, every `[data-fit]` element has `scrollWidth <= clientWidth`.
  - English: none of the Review Focus 5 words.
  - Escaping.
- [ ] **Step 2:** Run `node --test test/invitation-flat.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement. Copy the page's CSS sections 1–7 without the screen-only `.ui`, `.scaler` and `--s` rules. `cloneCards()` becomes two copies of the card string on the sheet page.
- [ ] **Step 4:** Run. Expected: PASS, and the full suite passes.
- [ ] **Step 5:** Commit `feat(sunflower): flat invitation cards piece`.

### Task 10: Invitation, folded (invitation-v1)

- **Files:** `pieces/invitation-folded.js` (reuses `invitation/parts.js` and `fit.js`), `texts.js`, `theme.json`, `test/invitation-folded.test.js`.
- **Papers:** A4 landscape only; 2 pages (outside, then inside), with the inside duplexed on the short edge.
- **Options:**
  - `backCover`: `minimalist | quote`;
  - `quote`: text, default "You are my sunshine, my only sunshine.";
  - `swapOutside`: bool;
  - `nicknameStyle`;
  - `guestLabelNumber`.
- **QR:** comes from `event.qr`, with the page's placeholder when it is empty.
- **Tests:**
  - parity against `invitation-v1.html` with fixture `putriYoga({nickname: "", map, qr: "location.png", islamic, bismillah})`, `worst <= 0.015`;
  - `swapOutside` swaps the two outside panels;
  - `backCover: quote` shows the quote;
  - resepsi-only, no families, long names, English and escaping, as in Task 9.
- **Before copying,** remove the stray `<!-- nickname: "" -->` comment inside the page's JS object (inventory item 2.2); it is not valid JS.
- **Commit:** `feat(sunflower): folded invitation piece`.

### Task 11: Keepsake props (photo-shoot props)

**Files:** `pieces/keepsake-props.js`, `pieces/props/shapes.js` (`piece`, `inset`, `arch`, `notch`, `wavyCircle`, `ribbonPath`, `liner`), `texts.js` (`props.*`), `theme.json`, `test/keepsake-props.test.js`

**Interfaces:**
- 6 A4-portrait SVG sheets.
- Options:
  - `photo1`, `photo2`: choice from `project.photos`, default the first two photos, or a placeholder;
  - `sheets`: counts of each sheet 1–6, default 1 each.
- textKeys `props.*`:
  - `quoteTitle`, `quote`, `ribbonText`, `verse`, `verseRef`;
  - `roles` (`["The Bride", "The Groom"]`);
  - `wife`, `husband`;
  - `sah`, `justMarried`, `alhamdulillah`;
  - `rsvp` (`["Konfirmasi Kehadiran", "Hadir", "Berhalangan"]`);
  - `invite1`, `invite2`.
- The calendar is computed from the first event's date: month name, first weekday and number of days.
- Arabic bismillah (Amiri, RTL) shows only when `religious.bismillah` is on. The verse, Alhamdulillah and SAH! show only when `religious.islamic` is on; when it is off, the neutral English alternatives in `props.*` are used.

- [ ] **Step 1: Write the failing tests**
  - Parity against `keepsake-props.html` with `islamic` and `bismillah` on and no photos; `worst <= 0.01`.
  - The calendar for 2027-02-14 starts on Sunday with 28 days.
  - Resepsi-only: the event card has one row and the times line has no "AKAD".
  - With religious off: no Arabic text, no "QS.", no "Alhamdulillah".
  - The Arabic glyphs render with Amiri: the text box width is greater than 0 and `document.fonts.check('16px Amiri')` is true.
  - English and escaping.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(sunflower): keepsake props piece`.

### Task 12: Keepsake props, gold

- **Files:** `pieces/keepsake-props-gold.js` (reuses `props/shapes.js`), `texts.js` (`propsGold.*`), `theme.json`, `test/keepsake-props-gold.test.js`.
- **Sheets:** 4 A4-portrait SVG sheets.
- **Fonts:** Bodoni Moda and Jost.
- **Line flower:** the gold page's own `#sfl` stays in this module.
- **Dates:** `dateLine1` and `dateLine2` come from `dateWords` (`dayWords`, `yearWords`).
- **Times:** the times line comes from events. The en template is `"Akad at {akad}, reception from {resepsi}"`; resepsi-only uses `"Reception from {resepsi}"`.
- **Verse:** shows only when `religious.islamic` is on.
- **Tests:** parity against `keepsake-props-gold.html` (`worst <= 0.01`), resepsi-only, religious off, English and escaping.
- **Commit:** `feat(sunflower): gold keepsake props piece`.

### Task 13: Keepsake set in Indonesian, and keeping the collection pages in sync

**Files:**
- Modify: `texts.js` (`id` versions of `schedule`, `menu`, `promises`, `quote`, `loveStory`, plus every English label the keepsake set prints)
- Modify: `pieces/keepsake-set.js` (`supports.langs: ["id","en"]`; labels read from texts)
- Create: `studio/scripts/sync-collection.mjs`, which copies the drawing code between the `BEGIN`/`END` markers into `collection/keepsake-print.html` and `collection/keepsake-collection.html`. It replaces the uncommitted scratch `gen.mjs`.
- Test: `studio/test/keepsake-set.test.js`, `studio/test/scripts.test.js`

- [ ] **Step 1: Write the failing tests**
  - An Indonesian render of the keepsake set contains "Susunan acara" and "Minggu, 17 Januari 2027", and none of the Review Focus 5 English labels such as "Order of the day" or "Kindly reply".
  - `node scripts/sync-collection.mjs --check` exits 0 when the two pages match the studio code and 1 with a clear message when they don't. The test edits a temp copy to prove the 1.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Indonesian wording follows the invitation's register: formal "Bapak/Ibu", "Ucapan & Doa".
- [ ] **Step 4:** Run. Expected: PASS. The keepsake parity (en) still gets 0.000%.
- [ ] **Step 5:** Commit `feat(sunflower): keepsake set in Indonesian; collection sync script`.

### Task 14: Plan 1 follow-ups and the guide

**Files:** `studio/server/projects.js`, `studio/shared/project.js`, `studio/web/project/details.js`, `studio/README.md`, and the tests.

- [ ] **Step 1: Write the failing tests**
  - Remove-photo control: a "Remove" button per photo takes the name out of `project.photos` (the file stays on disk) and survives a reload. `unionPhotos` respects a removal: the client sends `removedPhotos` with that save, and the server drops those names before the union.
  - A stored project with no `updatedAt` saves without a 409.
  - `create` removes the claimed folder when the first write fails (injected fs).
  - `PERSONAL_TEXTS` becomes an allowlist of what duplicate keeps (`schedule`, `menu` and every key without a personal meaning; see the list in the code comment). Duplicate keeps `religious`.
  - README:
    - lists every piece by its UI name;
    - mentions `project.json.bak` in the backup section;
    - says the banner has its own bleed.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the full suite. Expected: PASS.
- [ ] **Step 5:** Commit `fix(studio): remove photos, legacy saves, orphan folders; README for all pieces`.

---

## Calls made in this plan (check these)

- **Wrap, not redraw.** The source pages are HTML and CSS, so the contract gains HTML pages in shadow roots, which carry over their print CSS unchanged. Redrawing every page as SVG would be several thousand lines of new geometry, and it would drift from the pages the spec calls the design truth.
- **`fit(root)` is the one place a piece touches the DOM.** The invitations, poster and banner measure text with live fonts today, and a pure render can't measure.
- **The six guest books are one piece with a `style` option.** They share about 90% of their code; the spec lists them in one row.
- **The venue map becomes an uploaded image per event.** The drawn map in the invitations is Putri's street, hard-coded. For Putri, `make-map-image.mjs` turns it into a PNG once. Other couples upload a map image or leave it out. This is why the invitation parity limit is 1.5%.
- **Religious lines follow two project switches.** These are `bismillah` (existing) and a new `islamic`, which covers salam, InsyaAllah, the verse, Alhamdulillah and SAH!. The spec says "switched on per project, not hard-coded".
- **Indonesian texts keep each page's current mix of languages,** for example English covers on the guest book. That way Putri's Indonesian order prints exactly as today, and an English project gets everything in English.
- **The welcome banner brings its own bleed.** The studio's bleed option is ignored for it, as the spec says ("the banner already has bleed").
