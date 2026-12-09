# Print Studio Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline Windows print studio where Putri creates a project per couple, picks a theme first, enters details once, and exports print-ready PDFs (RGB, optional 3 mm bleed with crop marks, optional CMYK). The Sunflower keepsake set is the first piece, proving the whole path end to end.

**Architecture:** A Node.js server bound to 127.0.0.1 serves a plain-JS web UI (ES modules, no build step) and a JSON API. Projects are folders of files in `studio-data/`. Themes are folders of piece modules; one module renders a piece to page markup used both by the on-screen preview and by a print view that headless Chromium turns into a PDF. Ghostscript converts to CMYK when installed.

**Tech Stack:** Node.js 22 LTS (`node:http`, `node:test`, `node:fs/promises`), Playwright (Chromium) for PDF, Ghostscript for CMYK, `pdf-lib` (dev only) to inspect PDFs in tests.

**Spec:** `docs/superpowers/specs/2026-12-09-print-studio-design.md`

**Scope of this plan.** The spec is three pieces of work. This plan is the first: the studio itself plus one Sunflower piece (the keepsake set, ported from `collection/keepsake-print.html`). Two later plans follow, each written once this one ships:
- Plan 2: port the remaining Sunflower pages (invitation, guest books, date-night cards, keepsake props, voting poster, banner, wish cards) into piece modules, with Indonesian and English texts.
- Plan 3: design and build the Garden theme (pink and green, mostly white, white paper).

## Global Constraints

- Code lives in `studio/`; customer data in `studio-data/` next to it (override with env `STUDIO_DATA`). `studio-data/` is git-ignored.
- Server listens on `127.0.0.1` only, port `4173` (env `STUDIO_PORT` overrides).
- Fully offline at run time: no requests to Google Fonts or any CDN; fonts are local `.woff2` files in the theme folder.
- Windows: `setup.bat` (one-time) and `start.bat` (double-click: starts server, opens `http://127.0.0.1:4173/`).
- Plain JS ES modules, `"type": "module"`, no bundler, no front-end framework.
- Bleed is **3 mm**; crop marks sit in a **5 mm** slug outside the bleed.
- The RGB PDF is always kept next to a CMYK one.
- A piece the project's events or language doesn't support is warned about, never silently printed.
- Copy in the UI: sentence case, plain verbs, no all-caps labels.
- Event combos supported by v1 pieces: `akad+resepsi`, `resepsi`.

## Review Focus

1. **Path tricks in ids and file names** (`../`, backslashes, `C:\`, very long names) on project ids and photo uploads must be refused, never touch files outside `studio-data/`. Pinned in Task 2.
2. **Another site in the browser calling the API** (DNS rebinding or a cross-site POST) must be refused: wrong `Host` or foreign `Origin` → 403. Pinned in Task 4.
3. **A project file edited by hand or from an older version** (missing fields, unknown theme) must open with defaults filled in, or show a clear error naming the problem, never crash the server. Pinned in Task 2 and Task 4.
4. **Exporting while Ghostscript is missing** must still produce the RGB PDF and say CMYK isn't available, not fail the whole export. Pinned in Task 7.
5. **Photos too large or not images** (a 40 MB phone photo, a `.pdf` renamed `.jpg`) must be refused with a message, or accepted and shown, never break the preview. Pinned in Task 2 (limit 25 MB, magic-byte check for JPEG/PNG/WebP).

---

## File structure

```
studio/
  package.json              scripts: start, test; deps: playwright; devDeps: pdf-lib
  setup.bat  start.bat  README.md
  server/
    main.js                 boot: create server, listen, open browser
    paths.js                dataDir(), projectDir(id), safe join
    http.js                 router, JSON helpers, static files, localhost guards
    api.js                  route table for /api/*
    projects.js             project store on disk
    themes.js               load and validate themes and pieces
    export.js               Chromium PDF export (RGB, bleed)
    ghostscript.js          find gs, convert to CMYK
  shared/                   imported by the browser AND by Node tests
    dates.js                dates in words, id and en
    events.js               event combo from an event list
    project.js              defaultProject, normalizeProject, resolveTexts
    pack.js                 skyline packing (from collection/keepsake-print.html)
    page.js                 page frame: trim, bleed, crop marks
  web/
    index.html  couples.js        couples list + theme gallery (new couple)
    project.html  project.js      project screen
    print.html  print.js          print view used by preview and PDF
    api.js  app.css
  themes/sunflower/
    theme.json  fonts.css  fonts/*.woff2
    texts.js                default texts { en: {...}, id: {...} }
    art.js                  drawing helpers + defs (from collection/keepsake-collection.html)
    pieces/keepsake-set.js
  test/
    *.test.js  fixtures/theme-mini/...
```

## Shared contracts (used across tasks)

**Project file** `studio-data/projects/<id>/project.json`:

```js
{
  schema: 1, id: "putri-yoga", themeId: "sunflower", lang: "en", // "en" | "id"
  createdAt: ISO, updatedAt: ISO, archived: false,
  couple: { bride: Person, groom: Person },   // Person = {short, full, title, parents, relation, instagram}
  events: [ { id, type, name, date, start, end, venue, address, mapUrl, qr } ],
    // type: "akad" | "pemberkatan" | "ceremony" | "resepsi" | "other"; date "YYYY-MM-DD"; qr = photo file name or ""
  rsvpBy: "YYYY-MM-DD", religious: { bismillah: false },
  photos: [ "photo-1.jpg", ... ],
  texts: { "<key>": string | string[] | string[][] },   // only what the couple changed
  pieces: { "<pieceId>": { inOrder: bool, paper: "f4", options: {} } }
}
```

**Theme** `themes/<id>/theme.json`:
`{ id, name, description, stocks: [{ id, label, color }], fonts: "fonts.css", pieces: ["keepsake-set"], preview: "preview.svg" }`

**Piece module** `themes/<id>/pieces/<pieceId>.js`, default export:

```js
{
  id, name,
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["en"] },
  papers: [ { id: "a4", w: 210, h: 297 }, { id: "f4", w: 215, h: 330 }, { id: "a3", w: 297, h: 420 } ],
  bleed: false,                         // true only for pieces printed one per page at trim size
  stocks: ["ivory", "mahogany"],        // which theme stocks this piece needs
  options: [ { key, label, type: "number"|"choice"|"bool"|"counts", default, choices?, items? } ],
  textKeys: ["schedule", "menu", ...],  // keys of theme texts it reads (shown in the editor)
  render(ctx) -> { pages: [ { w, h, svg, bleedColor? } ], warnings: [string] }
}
// ctx = { project, texts, options, paper: {id,w,h}, lang, theme, assetUrl(file) }
```

**API** (all JSON; ids match `/^[a-z0-9][a-z0-9-]{0,63}$/`):

| Method, path | Body | Returns |
|---|---|---|
| GET `/api/themes` | | `[{ id, name, description, stocks, preview, pieces: [{ id, name, papers, supports, bleed, stocks, options, textKeys }] }]` |
| GET `/api/projects` | | `[{ id, bride, groom, themeId, firstDate, archived, updatedAt }]` |
| POST `/api/projects` | `{ themeId, lang, bride, groom }` | project |
| GET/PUT `/api/projects/:id` | project (PUT) | project |
| POST `/api/projects/:id/duplicate` | `{ bride, groom }` | new project |
| POST `/api/projects/:id/archive` | `{ archived }` | project |
| POST `/api/projects/:id/photos?name=x.jpg` | raw bytes | `{ file }` |
| GET `/files/:id/photos/:file` | | image |
| POST `/api/projects/:id/export` | `{ pieceId, paper, bleed, cmyk }` | `{ files: [rel paths], warnings }` |
| GET `/api/system` | | `{ ghostscript: string or null, dataDir }` |

---

### Task 1: Scaffold, dates and event combos

**Files:**
- Create: `studio/package.json`, `.gitignore` entry `studio-data/`, `studio/shared/dates.js`, `studio/shared/events.js`
- Test: `studio/test/dates.test.js`, `studio/test/events.test.js`

**Interfaces:**
- Produces: `dateWords(iso: string, lang: "en"|"id") -> { long, short, dots, words, dayName, month, year, day }`; `eventCombo(events: Event[]) -> "akad+resepsi" | "resepsi" | "other"`; `firstDate(events) -> iso | ""`.

- [ ] **Step 1: Write the failing tests**

```js
// dates.test.js
assert.deepEqual(pick(dateWords("2027-01-17", "en"), "long", "short", "dots"),
  { long: "Sunday, 17 January 2027", short: "17 January 2027", dots: "17.01.2027" });
assert.equal(dateWords("2027-01-17", "en").words, "Sunday, the seventeenth of January, two thousand twenty-seven");
assert.equal(dateWords("2027-01-17", "id").long, "Minggu, 17 Januari 2027");
assert.equal(dateWords("2027-01-17", "id").words, "Minggu, tujuh belas Januari dua ribu dua puluh tujuh");
assert.equal(dateWords("2027-02-29", "en"), null); // invalid date
// events.test.js
assert.equal(eventCombo([{type:"akad"},{type:"resepsi"}]), "akad+resepsi");
assert.equal(eventCombo([{type:"resepsi"}]), "resepsi");
assert.equal(eventCombo([{type:"pemberkatan"},{type:"resepsi"}]), "other");
assert.equal(eventCombo([]), "other");
assert.equal(firstDate([{date:"2027-01-18"},{date:"2027-01-17"}]), "2027-01-17");
```

- [ ] **Step 2: Run** `cd studio && node --test` — expected FAIL (modules missing).
- [ ] **Step 3: Implement** `shared/dates.js` (port number words from `collection/keepsake-collection.html` `words`/`yearWords`/`D`; add Indonesian: belas/puluh/ratus/ribu, "sebelas", "seratus", "seribu") and `shared/events.js`. Order of akad and resepsi in the list doesn't matter for the combo.
- [ ] **Step 4: Run** `node --test` — expected PASS.
- [ ] **Step 5: Commit** `feat(studio): scaffold, dates in words and event combos`

### Task 2: Projects on disk

**Files:**
- Create: `studio/shared/project.js`, `studio/server/paths.js`, `studio/server/projects.js`
- Test: `studio/test/project.test.js`, `studio/test/projects-store.test.js` (each test uses a fresh `fs.mkdtemp` data dir)

**Interfaces:**
- Consumes: `firstDate` (Task 1).
- Produces:
  - `defaultProject({ themeId, lang, bride, groom }) -> Project` (events default to akad 07.00 and resepsi 08.00 with empty dates)
  - `normalizeProject(raw) -> Project` (fills missing fields from `defaultProject`, keeps unknown keys, throws `ProjectError` only when `themeId` is missing)
  - `resolveTexts(themeTexts, lang, overrides) -> object` (theme `themeTexts[lang]`, falling back to `themeTexts.en` per key, then overrides)
  - `slugFor(bride, groom, taken: Set<string>) -> string` ("putri-yoga", then "putri-yoga-2")
  - store: `createStore(dataDir)` → `{ list(), create(input), read(id), save(project), duplicate(id, {bride, groom}), archive(id, archived), addPhoto(id, name, bytes) -> file, photoPath(id, file) }`
  - `paths.isSafeId(id) -> bool`, `paths.safeFileName(name) -> string | null`

- [ ] **Step 1: Write the failing tests** — assertions:
  - `slugFor("Putri", "Yoga", new Set(["putri-yoga"])) === "putri-yoga-2"`; `slugFor("Ni Luh Ayu", "Bagus", new Set()) === "ni-luh-ayu-bagus"`; accents stripped: `slugFor("Zoë","Andrés",…) === "zoe-andres"`.
  - `resolveTexts({en:{a:"A",b:"B"}, id:{a:"Aid"}}, "id", {b:"mine"})` deep-equals `{a:"Aid", b:"mine"}`.
  - `normalizeProject({ themeId: "sunflower" }).events.length === 2` and `.pieces` is `{}`; `normalizeProject({})` throws `ProjectError` with message `"Project has no theme"`.
  - store: `create` → `read` round-trips; `save` updates `updatedAt`; `list()` returns newest `updatedAt` first and includes archived with `archived: true`; `duplicate` copies photos folder and texts, new id, empty `pieces[*].inOrder`.
  - `read("../etc")`, `read("a/b")`, `read("C:\\x")` reject with `ProjectError("Unknown project")`; `addPhoto(id, "../../x.jpg", jpegBytes)` stores as `x.jpg` inside `photos/`; `addPhoto` with 25 MB + 1 byte rejects `"Photo is larger than 25 MB"`; bytes starting `%PDF` named `.jpg` reject `"Photo must be a JPEG, PNG or WebP image"`.
  - A hand-broken `project.json` (invalid JSON) → `read` rejects `ProjectError("project.json for putri-yoga can't be read: …")`, and `list()` still lists the other projects.
- [ ] **Step 2: Run** `node --test test/project.test.js test/projects-store.test.js` — expected FAIL.
- [ ] **Step 3: Implement.** Write files atomically (write `project.json.tmp`, then `rename`). Magic bytes: JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF....WEBP`.
- [ ] **Step 4: Run** the tests — expected PASS.
- [ ] **Step 5: Commit** `feat(studio): project files on disk`

### Task 3: Themes and the piece contract

**Files:**
- Create: `studio/server/themes.js`
- Test: `studio/test/themes.test.js`, fixture `studio/test/fixtures/theme-mini/{theme.json,texts.js,pieces/card.js}`

**Interfaces:**
- Produces: `loadThemes(themesDir) -> Promise<Theme[]>` where each `Theme` = manifest + `texts` + `pieces: Piece[]` (modules imported); `pieceWarnings(piece, project) -> string[]`; `publicTheme(theme)` (JSON-safe, no functions).

- [ ] **Step 1: Write the failing tests**
  - `loadThemes(fixtures)` returns one theme `mini` with one piece `card`.
  - A theme whose manifest lists a piece file that doesn't exist is skipped and reported: `loadThemes` resolves with `errors: ["theme-broken: piece 'nope' not found"]` (return shape `{ themes, errors }`).
  - `pieceWarnings(card /* supports events ["resepsi"], langs ["en"] */, projectWith(["akad","resepsi"], "id"))` deep-equals `["Card supports resepsi only events; this couple has akad and resepsi", "Card isn't available in Indonesian yet"]`.
- [ ] **Step 2: Run** — expected FAIL.
- [ ] **Step 3: Implement** with dynamic `import(pathToFileURL(...))`. Validate each piece has `id`, `name`, `papers` (non-empty), `render` function; skip and report otherwise.
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(studio): theme and piece loading`

### Task 4: HTTP server, API and localhost guards

**Files:**
- Create: `studio/server/http.js`, `studio/server/api.js`, `studio/server/main.js`
- Test: `studio/test/api.test.js` (starts the server on port 0 with a temp data dir and the fixture themes dir)

**Interfaces:**
- Consumes: store (Task 2), `loadThemes`, `publicTheme`, `pieceWarnings` (Task 3).
- Produces: `startServer({ port, dataDir, themesDir, openBrowser: false }) -> Promise<{ url, close() }>`. Static: `/` → `web/index.html`, `/web/*`, `/shared/*`, `/themes/*` (read-only), `/files/:id/photos/:file`. API as in the table above; errors are `{ error: message }` with 400 (bad input), 404 (unknown project/piece), 403 (guard), 413 (photo too big).

- [ ] **Step 1: Write the failing tests**
  - POST `/api/projects` `{themeId:"mini",lang:"en",bride:"Putri",groom:"Yoga"}` → 201 and `id === "putri-yoga"`; GET `/api/projects` lists it.
  - POST with `themeId:"nope"` → 400 `{ error: "Unknown theme nope" }`.
  - PUT with a body whose `id` differs from the URL → 400.
  - Request with header `Host: evil.example` → 403; POST with `Origin: https://evil.example` → 403; POST with `Origin: http://127.0.0.1:<port>` → OK; GET `/themes/../server/api.js` → 404.
  - A project folder with broken `project.json` → GET `/api/projects/:id` 422 `{ error: "project.json for … can't be read: …" }`; the server keeps serving other requests.
  - `server.address().address === "127.0.0.1"`.
- [ ] **Step 2: Run** — expected FAIL.
- [ ] **Step 3: Implement** on `node:http`. Body limit 26 MB for photos, 1 MB for JSON. `main.js` reads `STUDIO_PORT`/`STUDIO_DATA`, starts, and on Windows opens the browser with `start "" <url>` via `child_process` (`cmd /c`); elsewhere just logs the URL.
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(studio): local server and API`

### Task 5: Sunflower theme and the keepsake-set piece

**Files:**
- Create: `studio/themes/sunflower/{theme.json,fonts.css,texts.js,art.js,pieces/keepsake-set.js}`, `studio/themes/sunflower/fonts/` (Cormorant Garamond 400/500/600 + italics, Pinyon Script, as `.woff2`, OFL licence file included), `studio/shared/pack.js`
- Test: `studio/test/keepsake-set.test.js`, `studio/test/pack.test.js`

**Interfaces:**
- Consumes: `dateWords`, `eventCombo` (Task 1), `resolveTexts` (Task 2).
- Produces:
  - `pack(items: {key,w,h}[], W, H, gap, rotate) -> Page[]` (port of `pack` from `collection/keepsake-print.html`, unchanged behaviour)
  - `art.js` exports `buildDefs() -> string` (the `<defs>` markup) and the drawing helpers the pieces use; it takes colours and `PLAIN` as arguments instead of closure globals
  - theme stocks: `[{id:"ivory",label:"Warm ivory card",color:"#F5EFE3"},{id:"mahogany",label:"Mahogany card",color:"#542B2B"}]`
  - `texts.js`: `{ en: { schedule, menu, promises, quote, loveStory } }` with the current values from `CFG` in `collection/keepsake-collection.html`
  - piece `keepsake-set`: `supports {events:["akad+resepsi","resepsi"], langs:["en"]}`, `papers` A4/F4/A3, `bleed:false`, options `counts` (items and defaults as `LIST` in `collection/keepsake-print.html`), `gap` (choice 2/4/8, default 4), `rotate` (bool, false), `cut` (bool, true), `margin` (bool, true). `render(ctx)` returns the same sheets `build()` makes there, each page `{ w, h, svg }` where `svg` includes the `<defs>`.
- Where the current pieces read `CFG.akad`/`CFG.resepsi`/`CFG.venue`/`CFG.date`, they read from `ctx.project.events` (akad and resepsi by type); for `resepsi` combo the invitation line reads "Resepsi at 08.00" only.

- [ ] **Step 1: Write the failing tests**
  - `pack` with the default counts of the keepsake set on F4 (W 205, H 320, gap 4, rotate false) gives 6 pages (matches today's page).
  - `render` with Putri & Yoga (akad+resepsi on 2027-01-17, default counts, F4) returns 9 pages, each `w:215,h:330`; page 7 and 8 are the vow booklet front and back.
  - Every `svg` contains no `http` URL and no `fonts.googleapis` (offline).
  - With events `[resepsi only]` the invitation's svg contains `"Resepsi at 08.00"` and not `"Akad"`.
  - With `texts` override `{ menu: [["Dessert","Es buah"]] }` the menu page svg contains `"Es buah"`.
- [ ] **Step 2: Run** — expected FAIL.
- [ ] **Step 3: Implement** by moving code, not redrawing it: the drawing functions from `collection/keepsake-collection.html` (from `/* dates in words */` to the end of `cardList`) into `art.js` and the piece; the packing and sheet building from `collection/keepsake-print.html` into `pack.js` and the piece. Fonts: download the `.woff2` files once (Google Fonts CSS API with a modern user agent), commit them, and point `fonts.css` at them with relative URLs.
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(studio): sunflower theme with keepsake set`

### Task 6: Print view and PDF export (RGB and bleed)

**Files:**
- Create: `studio/web/print.html`, `studio/web/print.js`, `studio/shared/page.js`, `studio/server/export.js`
- Modify: `studio/server/api.js` (export route)
- Test: `studio/test/page.test.js`, `studio/test/export.test.js` (uses `pdf-lib` to read pages)

**Interfaces:**
- Consumes: server (Task 4), piece `render` (Task 5).
- Produces:
  - `frame(page, { bleed: bool }) -> { w, h, svg }`: no bleed → page unchanged; bleed → size `w + 16`, `h + 16` (3 mm bleed + 5 mm slug each side), background `page.bleedColor` (default `#ffffff`) filling trim + 3 mm, content offset by 8 mm, crop marks: 0.25 pt black lines, 4 mm long, starting 1 mm outside the bleed at each trim corner
  - print view URL: `/web/print.html?project=<id>&piece=<pieceId>&paper=<id>&bleed=0|1`; sets `@page { size: <w>mm <h>mm; margin: 0 }`, renders every page, waits for `document.fonts.ready`, then sets `window.__printReady = true` (or `window.__printError = message`)
  - `exportPdf({ url, outFile }) -> Promise<{ pages }>` (one shared Chromium launched lazily, closed on server close)
  - export route writes `studio-data/projects/<id>/exports/<pieceId>-<paper>-<YYYYMMDD-HHmm>[-bleed].pdf` and returns `{ files, warnings }` (warnings from `pieceWarnings`)
- [ ] **Step 1: Write the failing tests**
  - `frame({w:148,h:210,svg:""},{bleed:true})` gives `w:164, h:226` and the svg contains 8 crop-mark lines.
  - Export of `keepsake-set` on F4 for the Putri & Yoga fixture → PDF with 9 pages, each MediaBox 609.45 × 935.43 pt (±0.5).
  - Export with `bleed:1` on a piece declaring `bleed:false` → 400 `"Keepsake set is printed several to a sheet and has no bleed option"`.
  - A fixture piece with `bleed:true`, A5 → page size (148+16) × (210+16) mm.
  - Parity: page 1 of the studio PDF and page 1 of `collection/keepsake-print.html` printed at F4 (same counts) render (pdfium via `python3`, or Chromium screenshot, 72 dpi) with ≤ 1 % of pixels differing by more than 16 levels.
- [ ] **Step 2: Run** — expected FAIL.
- [ ] **Step 3: Implement.** `page.pdf({ preferCSSPageSize: true, printBackground: true })`; time out after 60 s with `"The print view didn't finish loading: <__printError or timeout>"`.
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(studio): print view and PDF export`

### Task 7: CMYK with Ghostscript

**Files:**
- Create: `studio/server/ghostscript.js`
- Modify: `studio/server/api.js` (`cmyk` flag on export, `/api/system`)
- Test: `studio/test/ghostscript.test.js`

**Interfaces:**
- Produces: `findGhostscript({ env, platform, exists }) -> string | null` (Windows: `gswin64c.exe` on PATH, else newest `C:\Program Files\gs\gs*\bin\gswin64c.exe`; others: `gs` on PATH); `toCmyk(gsPath, inFile, outFile) -> Promise<void>` (args `-dSAFER -dBATCH -dNOPAUSE -sDEVICE=pdfwrite -sColorConversionStrategy=CMYK -sProcessColorModel=DeviceCMYK -dCompatibilityLevel=1.6 -o <out> <in>`).
- Export with `cmyk:true` writes the RGB file **and** `…-cmyk.pdf`; if gs is missing, returns the RGB file with warning `"CMYK needs Ghostscript, which isn't installed. The RGB PDF was saved."`
- [ ] **Step 1: Write the failing tests**
  - `findGhostscript` with fake `exists` returning true only for `C:\Program Files\gs\gs10.04.0\bin\gswin64c.exe` and `…gs9.56.1…` picks `gs10.04.0`.
  - Export with `cmyk:true` and gs forced missing → 200, one file, the warning above.
  - When gs is installed (test environment installs it with `apt-get install -y ghostscript`): the `-cmyk.pdf` exists and its first page's content uses `/DeviceCMYK` (search the decompressed stream with `pdf-lib`), and page count equals the RGB file.
- [ ] **Step 2: Run** — expected FAIL.
- [ ] **Step 3: Implement** with `child_process.execFile` (no shell).
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(studio): optional CMYK export`

### Task 8: Couples list and theme-first new couple

**Files:**
- Create: `studio/web/index.html`, `studio/web/couples.js`, `studio/web/api.js`, `studio/web/app.css`, `studio/themes/sunflower/preview.svg`
- Test: `studio/test/ui-couples.test.js` (Playwright against `startServer`)

**Interfaces:**
- Consumes: API (Task 4).
- Produces: `web/api.js` exports `api.get(path)`, `api.post(path, body)`, `api.put(path, body)` throwing `Error(error)` from the JSON body.
- Screen: list of couples (names, theme, first event date, "Archived" filter), buttons *New couple* and per row *Open*, *Duplicate*, *Archive*. *New couple* opens step 1, the theme gallery (each theme: preview image on its stock colours, name, description), then step 2: bride, groom, language; *Create* → goes to `project.html?id=<id>`.
- Style from the collection's tokens (`--mahogany`, `--ivory`, Cormorant Garamond from the local theme fonts); the studio's own chrome stays neutral so themes don't clash.
- [ ] **Step 1: Write the failing test** — Playwright: open `/`, click *New couple*, the gallery shows "Sunflower Romance", pick it, fill Putri / Yoga, *Create* → URL ends `project.html?id=putri-yoga`; back on `/` the row "Putri & Yoga" is listed; *Duplicate* with "Ayu"/"Bagus" lists "Ayu & Bagus".
- [ ] **Step 2: Run** — expected FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(studio): couples list and theme gallery`

### Task 9: Project screen

**Files:**
- Create: `studio/web/project.html`, `studio/web/project.js`
- Modify: `studio/web/print.js` (export a `renderInto(el, params)` used by the preview)
- Test: `studio/test/ui-project.test.js`

**Interfaces:**
- Consumes: API (Tasks 4, 6, 7), `pieceWarnings` results via `/api/themes` + project, `print.js`.
- Screen (as the spec sketch): left panel — details (couple, language, events list with add/remove/reorder and type select, RSVP date, bismillah toggle, photos), pieces list with *in this order* ticks, selected piece's options and its texts (from `textKeys`, showing the theme default as placeholder; *Reset* clears the override); right — live preview of the selected piece at chosen paper, warnings above it, and *Export PDF* with *Bleed 3 mm* (disabled with reason when the piece has none) and *CMYK* (disabled with "Install Ghostscript to export CMYK" when `/api/system` says so). After export, the file list shows with *Open folder* (Windows: `explorer.exe /select,<file>` via a POST `/api/projects/:id/reveal`; elsewhere hidden).
- Theme can be changed from the details panel (confirm dialog); details and texts carry over, and ticked pieces the new theme doesn't have are listed as "Not in <theme>".
- Next to *Export PDF*, the piece's paper stocks are named ("Print on: Warm ivory card, Mahogany card") from the theme's `stocks`.
- Saves with PUT 600 ms after the last change; shows "Saved" / the error text.
- [ ] **Step 1: Write the failing test** — Playwright: create Putri & Yoga, set akad and resepsi date 2027-01-17, wait for "Saved", reload: date still 2027-01-17; preview shows 9 sheets; change menu text to "Es buah" → preview contains "Es buah"; switch language to Indonesian → warning "Keepsake set isn't available in Indonesian yet" shows; *Export PDF* → file list shows one `.pdf`.
- [ ] **Step 2: Run** — expected FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(studio): project screen with preview and export`

### Task 10: Windows setup, start and guide

**Files:**
- Create: `studio/setup.bat`, `studio/start.bat`, `studio/README.md`
- Test: `studio/test/scripts.test.js`

**Interfaces:**
- `setup.bat`: checks `node --version` (≥ 20, else prints how to install Node.js LTS and stops), runs `npm install`, `npx playwright install chromium`, then checks for Ghostscript and, if missing, prints "Optional: install Ghostscript for CMYK" with `winget install ArtifexSoftware.GhostScript`.
- `start.bat`: `cd /d "%~dp0"` then `node server\main.js`; window title "Print studio — keep this open".
- README (plain language, for Putri): one-time setup, daily start, where projects live, how to back up (`studio-data` folder), how to print (paper, bleed, CMYK note: proof mahogany and sunflower gold before a large run), and "make the GitHub repository private before selling".
- [ ] **Step 1: Write the failing test** — both `.bat` files exist, use CRLF line endings, `start.bat` contains `node server\main.js`; `npm test` script runs `node --test`.
- [ ] **Step 2: Run** — expected FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the whole suite** `cd studio && npm test` — expected all PASS.
- [ ] **Step 5: Commit** `feat(studio): Windows setup and start scripts`
