# Next.js Print Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `studio-next/`, an admin-only Next.js app where Putri picks a theme, enters a couple's details once, and exports every piece of 10 themes as print-ready PDF (RGB and CMYK), with each couple saved as JSON.

**Architecture:**
- **Stack:** one Next.js 16 App Router app, copying the conventions of `/home/user/cmhb-hris` (cloned read-only reference).
- **Engine:** the proven render engine and the Sunflower pieces from `studio/` move in as plain JS under `src/engine` and `src/themes/sunflower`, with `allowJs`, so print parity holds.
- **Server:** the store and export move into `src/server` behind Route Handlers.
- **New themes:** nine themes share a theme-aware core piece set (`src/engine/core`) driven by each theme's art module and tokens.

**Tech Stack:**
- Next.js 16.5.3, React 19.3.1, TypeScript 5;
- Tailwind 4.3.3 + daisyUI 5, lucide-react, framer-motion (sparingly);
- TanStack Query 5, zustand 5, axios;
- Vitest 5 + Testing Library + jsdom;
- Bun 1.4;
- Playwright 1.63.0 (PDF and print tests), sharp (photo previews), Ghostscript (CMYK), pdf-lib (tests).

**Spec:** `docs/superpowers/specs/2026-12-28-nextjs-studio-design.md`. Read it, including its "Builder-check answers" section.

## Global Constraints

- **Location:** all new code lives in `studio-next/` in this repo. Never modify `studio/` (the old app keeps working until retired). Copy from it; don't import across folders.
- **Conventions copied from cmhb-hris:** same dependency versions as its `package.json` (plus playwright 1.63.0, sharp, pdf-lib dev, react-markdown + remark-gfm for the guide), and the same folder roles:
  - `src/app` (routes, and `api/` for Route Handlers), `src/components`, `src/hooks`, `src/services` (`api/`, `core/createCrudService.ts`, `types/`), `src/server`, `src/constants`;
  - plus `src/engine` and `src/themes`.
- **Language:** TypeScript for all new code. `src/engine/**` and `src/themes/sunflower/**` stay `.js` ES modules (`allowJs: true`, `checkJs: false`).
- **Commands:**
  - `bun install`;
  - `bun run dev` (port 3000);
  - `bun run test` (Vitest);
  - `bun run test:print` (Playwright-driven print and parity suite, `node --test test-print/`);
  - `bun run lint`, `bun run typecheck`, `bun run build`.
- **Data:**
  - `DATA_DIR` env, default `path.resolve(process.cwd(), "../studio-data")`. Layout per couple: `projects/<id>/project.json`, `project.json.bak`, `photos/`, `photos/.preview/`, `exports/`.
  - The project shape is the old studio's (`studio/shared/project.js`, `schema: 1`): `themeId`, `couple`, `events`, `families`, `religious`, `lang`, `texts`, `photos: string[]`, `pieces: {[pieceId]: {inOrder, options}}`.
  - **Additive fields only:**
    - `photoMeta: {[file]: {role: "prewedding" | "other"}}`;
    - `themeHistory?: string[]`.
- **Pieces:** every piece module has a `kind`: one of `invitation`, `save-the-date`, `brochure`, `guest-book`, `wish-cards`, `welcome-banner`, `thank-you`, `table-numbers`, `menu`, `favor-tags`, `photo-prints`, or `extra`.
- **Sizes:** core-piece sizes are exactly the spec's table "1. Print sizes for the core pieces". The studio bleed default is 3 mm; the banner uses its own 5 mm.
- **Fonts:** SIL OFL fonts only, as files under `public/themes/<id>/fonts/` with an `OFL.txt` per family. There are no network font requests at runtime.
- **Religion:** for a new couple `religious = {bismillah:false, islamic:false}`. Every piece prints neutral wording when they are off.
- **UI:**
  - The UI is in English, in plain sentence case, with daisyUI components. The app theme is calm neutral, named `studio`, in light mode only, so the stationery provides the colour.
  - Every async view shows loading, error and empty states (copy the cmhb-hris `Indicator*` components).
- **Security (local, admin-only):** still treat every couple field as untrusted:
  - each piece string goes through `fill`, then `escHtml`;
  - file names go through `safeFileName`, ids through `isSafeId`;
  - no path traversal in any route.
- **Commits:** end every commit message with these lines, and never put a model ID in code:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01FtEVUJVV1kzdJSAvLQYZiD
  ```
- **Branch:** work on `prod/dash`.

## Review Focus

1. **Long names and long venue or address strings** on every core piece of every theme: they shrink or wrap inside their box and never spill past the trim. Tasks 10 and 11 add the long-name fixture test; Tasks 13–21 run it per theme.
2. **Couples with no photos, or with a photo file that went missing on disk:**
   - every photo slot prints a tasteful placeholder or hides;
   - a missing file gives a warning in "check before printing", not a broken image.
   
   Tests: Task 3 (remove), Task 10 (core slot), Task 8 (export warning).
3. **A second browser tab editing the same couple, and a stale save:** it gets a clear conflict banner with "Reload", never a silent overwrite. Tests: Task 3 (409), Task 6 (banner).
4. **Resepsi-only couples, or no families or parents entered:** there are no empty "Akad" rows, no dangling "Putra dari" lines, and no empty families heading. Tests: Tasks 10 and 11, then every theme task.
5. **A switch of theme after pieces were ticked and options set:** ticks map by kind, invalid options reset, and the admin sees which pieces were dropped. Test: Task 9.

---

### Task 1: Scaffold `studio-next` on the cmhb-hris conventions

**Files:**
- Create the app scaffold in `studio-next/`:
  - root files: `package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.mts`, `vitest.setup.ts`, `.gitignore`, `.env.example`, `setup.bat`, `start.bat`;
  - `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx` (redirects to `/couples`), `src/app/(studio)/layout.tsx`;
  - pages `src/app/(studio)/couples/page.tsx`, `themes/page.tsx`, `guide/page.tsx` and `settings/page.tsx`, each a placeholder `PageLayout`;
  - components copied and adapted from cmhb-hris: `src/components/{PageLayout,SideMenu,SidebarItem,Card,Alert,IndicatorLoading,IndicatorError,IndicatorEmptyData,ActionButton,FormInput,SelectField,Tabs,Breadcrumb}.tsx`;
  - `src/constants/menu.ts`.
- Test: `src/components/SideMenu.test.tsx`

**Interfaces:**
- Produces:
  - `MENU: {label, href, icon}[]`, which is Couples `/couples`, Themes `/themes`, Guide `/guide`, Settings `/settings`;
  - `<PageLayout title subtitle? actions? breadcrumb?>`;
  - the daisyUI theme name `studio`.

Steps:
- [ ] **Step 1:** Write `SideMenu.test.tsx`. It should:
  - render `<SideMenu pathname="/themes">`;
  - assert four links with the labels above;
  - assert that the Themes link has `aria-current="page"`.
- [ ] **Step 2:** Run `cd studio-next && bun install && bun run test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - **Copy, don't import,** from cmhb-hris: drop auth, permissions, the proxy and query-string logic.
  - **`package.json` scripts:** the cmhb-hris scripts minus `mock`, plus `test:print`.
  - **`setup.bat`:** check for Bun, run `bun install`, then `bunx playwright install chromium`. Report whether Ghostscript was found, and on Windows print the `winget install ArtifexSoftware.GhostScript` hint. Copy the old studio's `setup.bat` wording style.
  - **`start.bat`:** `bun run build` once if `.next` is missing, then `bun run start`, then open http://localhost:3000.
- [ ] **Step 4:** Run `bun run test && bun run lint && bun run typecheck && bun run build`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(studio-next): scaffold the Next.js studio on the cmhb-hris layout`.

### Task 2: Engine and the Sunflower theme

**Files:**
- Create:
  - `src/engine/` with copies of `studio/shared/{dates,events,pack,page,project,text,warnings}.js`;
  - `src/themes/sunflower/` with copies of `studio/themes/sunflower/{art,flora,texts}.js` and `pieces/**`;
  - `public/themes/sunflower/` with `fonts.css`, `fonts/` and `preview.png`;
  - `src/themes/registry.ts`, `src/themes/types.ts`.
- Modify: add `kind` to each Sunflower piece:
  - `invitation-flat` → `invitation`;
  - `guest-book` → `guest-book`;
  - `wish-cards` → `wish-cards`;
  - `welcome-banner` → `welcome-banner`;
  - all others → `extra`.
- Test: `src/engine/*.test.ts`, ported from `studio/test/{text,dates,events,pack,page,project,flora}.test.js` to Vitest, keeping the same cases; `src/themes/registry.test.ts`.

**Interfaces:**
- Produces:
  - `type PieceModule`, which mirrors the old contract, with `id`, `name`, `kind`, `supports`, `papers`, `paperFor?`, `defaultPaper?`, `bleed`, `stocks`, `options`, `textKeys`, `render(ctx)`, `css?` and `fit?`;
  - `type ThemeEntry = {id, name, description, stocks, fontsHref: "/themes/<id>/fonts.css", preview: "/themes/<id>/preview.png", texts, pieces: PieceModule[], tokens?: ThemeTokens}`;
  - `listThemes(): ThemeEntry[]` and `getTheme(id): ThemeEntry | undefined`, as static imports, since there is no filesystem scan;
  - `publicTheme(t)`, the JSON-safe summary: no functions, with pieces as `{id,name,kind,papers,defaultPaper,bleed,options,supports,textKeys}`.
- **Render ctx:** exactly the old `renderInto` ctx, `{project, texts, options, paper, lang, theme, assetUrl}`.

Steps:
- [ ] **Step 1:** Port the engine tests. In `registry.test.ts`:
  - `getTheme("sunflower").pieces.length === 10`;
  - every piece has a `kind` from the Global Constraints list;
  - each piece renders `sampleProject()` (a fixture you add in `src/engine/fixtures.js`, the `putriYoga` data from `studio/test/parity.js`) on its default paper without throwing, and returns at least one page.
- [ ] **Step 2:** Run `bun run test`. Expected: FAIL.
- [ ] **Step 3:** Copy the files.
  - Fix import paths only. Behaviour changes are not allowed.
  - Fonts move to `public/`, so piece code that referenced font URLs must use `/themes/sunflower/fonts/...`.
- [ ] **Step 4:** Run `bun run test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): engine and Sunflower theme`.

### Task 3: Project store and API

**Files:**
- Create:
  - `src/server/{paths,projects,photos,config,respond}.ts`;
  - Route Handlers:
    - `src/app/api/projects/route.ts` (GET list, POST create);
    - `src/app/api/projects/[id]/route.ts` (GET, PUT, DELETE = archive);
    - `src/app/api/projects/[id]/duplicate/route.ts`;
    - `src/app/api/projects/[id]/photos/route.ts` (POST upload, with `?for=qr|map`);
    - `src/app/api/projects/[id]/photos/[file]/route.ts` (GET with `?size=preview`, DELETE);
    - `src/app/api/themes/route.ts`.
- Test: `src/server/projects.test.ts`, `src/server/photos.test.ts`, `src/app/api/projects/route.test.ts`.

**Interfaces:**
- Consumes: `normalizeProject`, `defaultProject` and `slugFor` from `src/engine/project.js`; `listThemes`.
- Produces:
  - `createStore(dataDir, {fs?})` with these methods:
    - `list() -> ProjectSummary[]`, where a summary is `{id, themeId, bride, groom, date, updatedAt, archived, cover?}`;
    - `create({themeId, bride, groom, lang}) -> Project`;
    - `get(id)`;
    - `save(project, {removedPhotos?: string[]}) -> Project`, which throws `ProjectError("conflict")` when the stored `updatedAt` is newer than the incoming one;
    - `duplicate(id)`;
    - `archive(id)`;
    - `addPhoto(id, name, bytes, {for?}) -> {file}`;
    - `removePhoto(id, file)`;
    - `photoPath(id, file, {preview?})`.
  - HTTP errors: JSON `{error, code}` with status 400 invalid, 404 not_found, 409 conflict, 413 too_large, 415 unsupported.
  - `config.dataDir`, from `DATA_DIR` or the default.

Steps:
- [ ] **Step 1: Write the failing tests.** Use temp dirs and call the handlers with `new Request(...)`.
  - **Creating and saving:**
    - create, then get, round-trips;
    - a save writes `project.json.bak` with the previous content;
    - a save with an older `updatedAt` gives 409;
    - a stored project with no `updatedAt` saves without 409;
    - a stored project with no `themeId` loads as `sunflower`.
  - **Failed create:** when the first write fails (injected fs), the claimed folder is removed.
  - **Duplicate:** it keeps theme, texts in the allowlist (`schedule`, `menu`, and every key without a personal meaning, as in the old `PERSONAL_TEXTS` comment), `religious`, pieces and options. It blanks the couple, events, families, photos and `photoMeta`.
  - **Uploading photos:**
    - an upload of `a.jpg` adds it to `photos` and to `photoMeta` as `prewedding`, and writes `photos/.preview/a.jpg` at most 1600 px wide;
    - a 26 MB file gives 413;
    - a `.gif` gives 415;
    - `?for=map` does not add to `photos`.
  - **Removing photos:**
    - removing takes the name out of `photos` and `photoMeta` but leaves the file on disk;
    - a later save from a stale client that still lists it does not bring it back (`removedPhotos`);
    - the store unions the other names.
  - **Unsafe names:** `GET` of `../project.json` gives 400.
  - **Archive:** an archived project is hidden from `list()` unless `?archived=1`.
- [ ] **Step 2:** Run `bun run test src/server src/app/api`. Expected: FAIL.
- [ ] **Step 3:** Port `studio/server/{paths,projects}.js` to TS, including atomic write and `.bak`. Add the photo handling with `sharp` (`.rotate().resize({width:1600, withoutEnlargement:true})`). All handlers use `export const runtime = "nodejs"`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): project store, photos and API`.

### Task 4: Services and hooks

**Files:**
- Create:
  - `src/services/core/createCrudService.ts`, adapted from cmhb-hris;
  - `src/services/api/{projects,themes,exports}.ts`;
  - `src/services/types/{project,theme}.ts`;
  - `src/hooks/{useProjects,useProject,useThemes,useSaveProject,usePhotos}.ts`;
  - `src/app/providers.tsx` (QueryClientProvider).
- Test: `src/services/api/projects.test.ts`, `src/hooks/useSaveProject.test.tsx`.

**Interfaces:**
- Produces:
  - `projectsService.list / get / create / update(project, {removedPhotos}) / duplicate / archive / uploadPhoto(id, file, for?) / removePhoto(id, file)`;
  - `themesService.list() -> PublicTheme[]`;
  - `useSaveProject(id)`, a debounced autosave (800 ms) exposing `{status: "idle"|"saving"|"saved"|"conflict"|"error", save(patch)}`. It merges patches into the cached project and sends the last `updatedAt`.

Steps:
- [ ] **Step 1: Write the failing tests** (axios mocked):
  - `update` sends `PUT /api/projects/x` with body `{project, removedPhotos}`;
  - `useSaveProject` coalesces three `save()` calls within 800 ms into one PUT;
  - on a 409 the status becomes `"conflict"`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): services and query hooks`.

### Task 5: Couples list and the new-couple wizard

**Files:**
- Create:
  - `src/app/(studio)/couples/page.tsx`;
  - `src/app/(studio)/couples/new/page.tsx`;
  - `src/components/couples/{CoupleCard,ThemeCard,ThemePicker,NewCoupleWizard,CoupleBasicsForm}.tsx`.
- Test: `src/components/couples/NewCoupleWizard.test.tsx`, `src/app/(studio)/couples/page.test.tsx`.

**Interfaces:**
- Consumes: `useProjects`, `useThemes`, `projectsService.create` and `uploadPhoto`.
- Produces: the route `/couples/[id]`, which Task 6 implements and the wizard redirects to on finish.

Steps:
- [ ] **Step 1: Write the failing tests.**
  - **Couples page:**
    - it lists two fixture couples;
    - searching "yoga" filters to one;
    - an empty list shows "No couples yet" with a "New couple" button.
  - **Wizard:**
    - Step 1 shows every theme as a card and "Next" stays disabled until one is picked.
    - Step 2 requires the bride and groom short names and the language. Picking Emerald Arabesque shows the hint "This theme suits Islamic wording. You can switch it on in Details."
    - Step 3 lets her drop photos or skip.
    - "Create couple" calls create, uploads the photos, then navigates to `/couples/<id>`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - The theme cards show the preview image, name, description and the number of pieces.
  - A couple card shows the theme thumbnail, the names in the theme's display font, the first event date, and the updated time as "2 days ago".
  - Menu actions on a couple card: open, duplicate, archive (with a confirm dialog).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): couples list and new-couple wizard`.

### Task 6: Couple page with the Details and Photos tabs

**Files:**
- Create:
  - `src/app/(studio)/couples/[id]/page.tsx` and `layout.tsx` (tabs: Details, Photos, Pieces, Texts, Export);
  - `src/components/couple/{DetailsForm,PersonFields,EventFields,FamiliesField,ReligiousFields,SaveStatus,ConflictBanner,PhotoGrid,PhotoUpload}.tsx`;
  - `src/stores/coupleTab.ts` (zustand: active tab and selected piece).
- Test: `src/components/couple/DetailsForm.test.tsx`, `src/components/couple/PhotoGrid.test.tsx`.

**Interfaces:**
- Consumes: `useProject`, `useSaveProject`, `usePhotos`.
- Produces: the tab route params `?tab=details|photos|pieces|texts|export`, used by Tasks 7 and 8.

Steps:
- [ ] **Step 1: Write the failing tests.**
  - **Autosave:**
    - typing the bride's full name autosaves;
    - `SaveStatus` shows "Saving…" then "Saved".
  - **Events:**
    - choosing "Resepsi only" hides the akad fields and saves `events` with one entry;
    - the date field shows the formatted day ("Minggu, 17 Januari 2027" for id).
  - **Families:** one per line; blank lines are dropped on save.
  - **Conflict:** a 409 shows `ConflictBanner` with the text "This couple was changed in another tab" and a "Reload" button.
  - **Photo grid:**
    - it shows the photos with their role;
    - toggling the role to "other" saves `photoMeta`;
    - "Remove" asks to confirm, then calls `removePhoto`;
    - drag or arrow buttons reorder `photos`;
    - the QR and map uploads appear per event in `EventFields`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - Fields mirror `studio/web/project/details.js`; read it for the field list and labels.
  - Group them in `FormSection` cards: Couple, Parents, Events, Families, Religious and language.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): couple details and photos`.

### Task 7: Live preview, the Pieces tab and the Texts tab

**Files:**
- Create:
  - `src/engine/renderPages.js`, which ports `renderInto`'s page assembly from `studio/web/print.js` and takes `{piece, project, theme, paper, bleed, assetUrl}`;
  - `src/components/preview/{PiecePreview,PageView,useThemeFonts}.tsx`;
  - `src/components/pieces/{PieceList,PieceOptions,OptionControl}.tsx`;
  - `src/components/texts/TextsEditor.tsx`.
- Test: `src/components/pieces/PieceOptions.test.tsx`, `src/components/texts/TextsEditor.test.tsx`, `src/engine/renderPages.test.js`.

**Interfaces:**
- Consumes: `getTheme`, the render ctx (Task 2), `useSaveProject`.
- Produces:
  - `renderPages(el, {piece, project, theme, paperId, bleed, assetUrl}) -> Promise<{warnings: string[]}>`, used by the print route in Task 8;
  - `assetUrl(projectId, file, {preview})`, which returns `/api/projects/<id>/photos/<file>` (plus `?size=preview` for screen).

Steps:
- [ ] **Step 1: Write the failing tests.**
  - **`renderPages` (jsdom):** for an SVG piece it appends one `.page` per page, sized in mm. For an HTML piece it creates a shadow root containing `.page-box`.
  - **Option controls:** `PieceOptions` renders each option type from the old `web/project/pieces.js`:
    - choice with `{value,label}` chips;
    - `defaultBy` resolved against the current style;
    - number;
    - text;
    - `choicesFrom: "photos"`, which lists the couple's prewedding photos first;
    - counts;
    - paper chips hidden for `paperFor`;
    - for `bleed: "own"`, the note "This banner has its own bleed".
  - **Saving pieces:** ticking "In this order" saves `pieces[id].inOrder = true`.
  - **Texts editor:**
    - it lists the piece's `textKeys` with human labels: the last key segment in sentence case, so `invitation.weddingOf` → "Wedding of", and never "Invitation.wedding of";
    - an edit saves to `project.texts`;
    - "Reset" removes the key.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - **Layout:** the Pieces tab is a two-pane layout. On the left, the piece list with thumbnails and kind badges. On the right, the options above a large live preview that is scaled to its width (ResizeObserver, disconnected on unmount) and has a page switcher.
  - **Fonts:** the theme's `fontsHref` is linked once per theme.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): live preview, pieces and texts`.

### Task 8: Print route, PDF and CMYK export, the Export tab and Settings

**Files:**
- Create:
  - `src/app/print/[id]/[piece]/page.tsx` (a bare page, no studio chrome, with `?paper=&bleed=`);
  - `src/server/{export,ghostscript}.ts`, ported;
  - `src/app/api/projects/[id]/export/route.ts` (POST `{pieces?: string[], cmyk: boolean, bleed: boolean}`);
  - `src/app/api/projects/[id]/files/route.ts` and `files/[file]/route.ts` (list and download);
  - `src/app/api/settings/route.ts` (GET `{dataDir, ghostscript: {found, path}}`);
  - `src/components/export/{ExportPanel,CheckList,FileList}.tsx`;
  - the `settings/page.tsx` content;
  - `test-print/{helpers,parity,export}.test.js`, ported from `studio/test/{parity.js,export.test.js}` and the parity cases of the piece tests.
- Test: `src/components/export/ExportPanel.test.tsx` and the `test-print/` suite.

**Interfaces:**
- Consumes: `renderPages`, `createStore`, `pieceWarnings`.
- Produces:
  - `exportPiece({projectId, pieceId, paperId, bleed, cmyk}) -> {files: string[], warnings: string[]}`;
  - file names `<piece>-<paper>[-bleed][-cmyk].pdf`, as in the old studio;
  - `photoWarnings(project, piece, options) -> string[]`, which covers a missing file and an effective resolution below 200 dpi in its slot.

Steps:
- [ ] **Step 1: Write the failing tests.**
  - **Export panel:**
    - it lists only the ticked pieces;
    - "Export all ticked" posts them;
    - the CMYK checkbox is disabled with the text "Install Ghostscript to export CMYK" when settings say it isn't found;
    - warnings group per piece.
  - **Print suite (`test-print/`):**
    - it starts `next start` on a free port, with `DATA_DIR` set to a temp dir;
    - every Sunflower parity case from `studio/test` passes within its current limit (wish-cards, date-night, the six guest-book styles, the poster, the banner, the flat and folded invitations, the props, the gold props, the keepsake set);
    - the export writes the PDF and the `-cmyk.pdf` when `gs` exists;
    - a missing photo file gives the warning `A photo didn't load: <file>`.
- [ ] **Step 2:** Run `bun run test && bun run build && bun run test:print`. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - **Pages and browser:** the print page calls `renderPages` and then sets `window.__printReady = {warnings}`. `exportPdf` waits for it, prints with `preferCSSPageSize`, and closes the browser on shutdown.
- [ ] **Step 4:** Run. Expected: PASS, with the parity values recorded in the report.
- [ ] **Step 5:** Commit `feat(studio-next): print route, PDF and CMYK export`.

### Task 9: Import and download data, and theme switching

**Files:**
- Create:
  - `src/server/archive.ts` (zip read and write; use `fflate`);
  - `src/app/api/import/route.ts` (POST, a `.json` or `.zip`);
  - `src/app/api/projects/[id]/download/route.ts` (GET `?photos=1` for a zip);
  - `src/engine/switchTheme.js`;
  - `src/components/couple/{ThemeSwitchDialog,DataMenu}.tsx`.
- Test: `src/engine/switchTheme.test.js`, `src/server/archive.test.ts`.

**Interfaces:**
- Produces: `switchTheme(project, fromTheme, toTheme) -> {project, dropped: {pieceId, name}[], reset: {pieceId, option}[]}`.

Steps:
- [ ] **Step 1: Write the failing tests.**
  - **Mapping by kind:** Sunflower → Kawung (a stub theme in the test with core pieces).
    - `invitation-flat` ticked → Kawung `invitation` ticked;
    - `keepsake-props` (extra) → dropped and listed;
    - an option `style:"journal"` that doesn't exist on the target → reset and listed.
  - **Zip:** a zip round-trips the project and its photos.
  - **Import:**
    - importing a JSON whose id is taken creates `<slug>-2`;
    - an import with a missing `themeId` becomes Sunflower;
    - a zip entry named `../x` is rejected with 400.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - Data actions sit in the couple page header: "Download data", "Download data and photos", and "Change theme…".
  - The dialog lists what will change before it applies.
  - The Import button is on the Couples page.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): import, download and theme switching`.

### Task 10: Core piece engine, part 1: contract and six card pieces

**Files:**
- Create:
  - `src/engine/core/{tokens,layout,fitText,photoSlot,texts}.js`;
  - pieces `src/engine/core/pieces/{invitation,save-the-date,thank-you,table-numbers,menu,favor-tags}.js`;
  - `src/engine/core/makeCorePieces.js`;
  - `src/themes/sunflower/core-art.js` (a Sunflower adapter built on `flora.js` and `art.js`).
- Modify: `src/themes/registry.ts`, so Sunflower adds core pieces for the kinds it lacks (`save-the-date`, `thank-you`, `table-numbers`, `menu` and `favor-tags` now; the rest in Task 11).
- Test: `src/engine/core/core-pieces.test.js`.

**Interfaces:**
- Produces:
  - `type ThemeTokens = {palette: {paper, ink, accent, accent2, muted, line}, fonts: {display, serif, sans, script}, card: "rect"|"arch"|"scallop"|"ticket"|"deco", stocks: {id,label,color}[]}`;
  - `type ThemeArt`, with these methods, each returning an SVG fragment string sized by the arguments:
    - `defs()`;
    - `corner(w, h, size, which)`;
    - `frame(w, h, margin)`;
    - `divider(cx, cy, half)`;
    - `motif(cx, cy, size)`;
    - `monogram(cx, cy, size, initials)`;
    - `pattern(x, y, w, h, opacity)`;
    - `photoFrame(x, y, w, h)`;
  - `makeCorePieces(themeId, tokens, art, {only?: kind[]}) -> PieceModule[]`, with piece ids equal to their kinds;
  - `coreTexts`, the id/en defaults for every core key (`core.*`), with neutral and Islamic variants for the opening, closing and blessing lines;
  - `photoSlot(ctx, {x,y,w,h, option:"photo"})`, which defaults to the first prewedding photo, gives a placeholder when there is none, and warns when the chosen file is missing;
  - `fitText(text, maxW, {size, min, font})`, which shrinks by character count: copy `sz` and `fitSize` from `src/themes/sunflower/pieces/keepsake-props.js`.

Steps:
- [ ] **Step 1: Write the failing tests**, for each of the six pieces with the Sunflower core art:
  - it renders A4 sheets at the spec sizes, with the card counts per sheet from the spec table and cut marks;
  - escaping: bride `<b>x</b>` and groom `A & "B"` print as text;
  - the English render contains none of: Dari, Alamat, Ucapan, Siapa, Kepada, Januari, Minggu, Selesai, Turut;
  - resepsi-only shows no "Akad";
  - the long-name fixture (groom full name "Muhammad Yoga Adha Pratama Wicaksono", venue "Gedung Serbaguna Masjid Agung Al-Ikhlas Kecamatan Sukmajaya") gives every text element's estimated width ≤ its box. Expose `layout.boxes` from `render` for the test;
  - with `islamic` off there is no "Assalamu", "InsyaAllah" or "Allah";
  - a photo option with no photos gives the placeholder, and with photo `x.jpg` it gives an `<image href=".../x.jpg">`;
  - table-numbers with `count: 14` makes 4 sheets.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - **Pages:** SVG pages only, in mm units. Each piece lays out from tokens and art. Card shapes come from `tokens.card`.
  - **Options:**
    - every piece has `stock`;
    - the invitation, save-the-date and thank-you have `photo` (`choicesFrom: "photos"`, plus "No photo");
    - the invitation also has `layout: "classic"|"photo-top"|"photo-full"`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): core piece engine and six card pieces`.

### Task 11: Core piece engine, part 2: brochure, guest book, wish cards, banner and photo prints

**Files:**
- Create: `src/engine/core/pieces/{brochure,guest-book,wish-cards,welcome-banner,photo-prints}.js`.
- Modify:
  - `makeCorePieces.js`;
  - `src/themes/sunflower` registry entry: Sunflower gains `brochure` and `photo-prints` from core, and keeps its own guest book, wish cards and banner.
- Test: extend `src/engine/core/core-pieces.test.js`.

**Interfaces:**
- Consumes: Task 10's tokens, art, `photoSlot` and `fitText`.
- Produces:
  - `brochure`: 2 pages (outside, inside), with `duplex: "short"` on the inside page, and panels for cover, rundown, venue with map and QR, families, photo and closing;
  - `guest-book`: `style: "lined"|"prompts"|"signin"` and `pages`, defaulting to 10, plus a cover;
  - `welcome-banner`: `paperFor` from `widthCm` (75), `heightCm` (100) and `bleedMm` (5), `bleed: "own"`, and `photo`;
  - `photo-prints`: `layout: "polaroid"|"framed"` and `photos` (multi-choice from photos), 4 polaroids per A4, framed on A5;
  - `wish-cards`: A6, 4-up.

Steps:
- [ ] **Step 1: Write the failing tests**, the same set as Task 10 for each piece, plus:
  - the brochure rundown lists both events, or one for resepsi-only;
  - the brochure omits the families panel heading when there are no families;
  - the banner at 75 × 100 cm with 5 mm bleed is a 760 × 1010 mm page;
  - photo-prints with 6 photos as polaroids makes 2 sheets.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): brochure, guest book, wish cards, banner, photo prints`.

### Task 12: Theme kit: a scaffold script, the screenshot sheet and preview images

**Files:**
- Create:
  - `scripts/new-theme.mjs` (`bun scripts/new-theme.mjs <id> "<Name>"`, which writes the folder skeleton);
  - `scripts/theme-sheet.mjs` (`bun scripts/theme-sheet.mjs <id>`, which renders every piece's first page with the sample couple into `docs/theme-sheets/<id>.png` and writes `public/themes/<id>/preview.png` from the invitation front);
  - `src/themes/README.md` (how a theme is built);
  - `test-print/themes.test.js`.
- Test: `test-print/themes.test.js`.

**Interfaces:**
- Produces:
  - a theme folder `src/themes/<id>/{theme.ts (exports a ThemeEntry built with makeCorePieces), art.js (ThemeArt), texts.js (overrides of coreTexts, optional)}` plus `public/themes/<id>/{fonts.css,fonts/,preview.png}`;
  - `themes.test.js` iterates `listThemes()`. For each theme and each core piece (`kind` other than `extra`; Sunflower's bespoke pieces keep their own tests) it renders in the real browser, with the long-name fixture and the Putri fixture, and asserts that:
    - there are no console errors;
    - every `text` bbox is inside its page trim;
    - `document.fonts.check` is true for the theme fonts.

Steps:
- [ ] **Step 1:** Write `themes.test.js` (it runs Sunflower now). Run `bun run test:print`. Expected: it passes for Sunflower. Then the script tests: `new-theme.mjs demo` creates the files, and the registry test lists the theme after registration.
- [ ] **Step 2:** Implement both scripts. The sheet is a grid of the first pages, labelled with the piece names.
- [ ] **Step 3:** Run the sheet for Sunflower and check the PNG by viewing it.
- [ ] **Step 4:** Commit `feat(studio-next): theme kit and screenshot sheets`.

### Tasks 13–21: one new theme each

Each task follows the same steps. Only the theme row differs.

**Files per theme `<id>`:**
- `src/themes/<id>/{theme.ts,art.js,texts.js}`;
- `public/themes/<id>/{fonts.css,fonts/*.woff2,fonts/OFL-*.txt,preview.png}`;
- `docs/theme-sheets/<id>.png`;
- the registry entry in `src/themes/registry.ts`.

**Steps per theme:**
- [ ] **Step 1:** Run `bun scripts/new-theme.mjs <id> "<Name>"`. Add the theme to the registry. Run `bun run test && bun run test:print`. Expected: the theme tests fail until the art exists.
- [ ] **Step 2:** Draw the art module.
  - Make it original, as SVG paths, in the character given below.
  - Every method returns well-formed SVG.
  - Ornaments must stay inside the trim and keep text areas clear. The layout exposes its safe area; respect `layout.safe`.
- [ ] **Step 3:** Choose the fonts from the theme row, download the woff2 files and their OFL licence from the Google Fonts GitHub repository (`github.com/google/fonts`, folder `ofl/<family>`), and write `fonts.css`.
- [ ] **Step 4:** Run `bun run test && bun run test:print` until both pass, then run `bun scripts/theme-sheet.mjs <id>`. View the sheet PNG and fix every item that fails the spec's quality bar: no clipping, text at least 7 pt and legible, balanced composition, consistent ornaments, not clip art.
- [ ] **Step 5:** Commit `feat(studio-next): <Name> theme`.

| Task | id | Name | Palette (paper / ink / accent / accent2) | Fonts (display / serif / sans / script) | Card | Art character |
|---|---|---|---|---|---|---|
| 13 | `kawung` | Kawung Heritage | #F4EBDD / #3B2416 / #8A5A2B / #C9A25E | Cinzel / Cormorant Garamond / Jost / Great Vibes | rect | sogan batik: kawung four-petal grid pattern, a gunungan motif, parang border strips |
| 14 | `eucalyptus` | Eucalyptus Sage | #FAF8F2 / #2F3A32 / #8FA58C / #C8D3C0 | Cormorant / EB Garamond / Montserrat / Allura | arch | eucalyptus and olive sprigs in fine line art, a single sprig divider, lots of air |
| 15 | `peony` | Dusty Rose Peony | #FBF3F1 / #4A2E33 / #C98B92 / #B48A6E | Playfair Display / Cormorant Garamond / Lato / Parisienne | scallop | layered blush peony clusters (translucent petals), rose-gold hairline frame |
| 16 | `deco` | Midnight Deco | #14213D / #F3E9D2 / #C9A54C / #8C7A4B | Poiret One / Cormorant SC / Josefin Sans / Italianno | deco | Art Deco fans, stepped corners, sunburst monogram badge, gold on navy |
| 17 | `boho` | Terracotta Boho | #F3E6D8 / #5B3A29 / #C46A43 / #D9B48F | Cormorant Upright / Lora / Karla / Sacramento | arch | pampas plumes, dried palm leaves, sun arch, terracotta and sand |
| 18 | `ivory` | Ivory Script | #FFFDF8 / #1E1E1E / #9C8B6E / #D8D2C4 | Bodoni Moda / Libre Caslon Text / Inter / Pinyon Script | rect | typographic minimal: hairline double frame, a monogram wreath of fine lines, no florals |
| 19 | `hydrangea` | Hydrangea Blue | #F5F8FB / #23364A / #7E9CC0 / #B9C6D3 | Cormorant Garamond / Crimson Pro / Nunito Sans / Alex Brush | scallop | dusty-blue hydrangea florets (overlapping translucent 4-petal clusters), silver line |
| 20 | `tropical` | Tropical Bali | #F7F4EC / #1F3B2C / #2F6B4F / #E8C77A | Marcellus / Cormorant Garamond / Raleway / Dancing Script | ticket | monstera and palm leaves, frangipani flowers, Balinese canang dot border |
| 21 | `arabesque` | Emerald Arabesque | #F6F1E4 / #10372B / #1F6B52 / #C8A24A | Cinzel Decorative / Amiri / Jost / Aref Ruqaa | arch | eight-point star geometric pattern, mihrab arch frame, gold arabesque corners; sets `suggestsIslamic: true` |

### Task 22: Themes gallery page

**Files:**
- Create:
  - `src/app/(studio)/themes/page.tsx`;
  - `src/app/(studio)/themes/[id]/page.tsx` (every piece rendered with the sample couple, through `PiecePreview`);
  - `src/components/themes/{ThemeGallery,ThemeSwatch}.tsx`.
- Test: `src/components/themes/ThemeGallery.test.tsx`.

Steps:
- [ ] **Step 1:** Write the failing tests:
  - the gallery shows 10 theme cards, each with its palette swatches and piece count;
  - a card links to `/themes/<id>`;
  - "Use this theme" links to `/couples/new?theme=<id>`, which preselects step 1 (add this to Task 5's wizard).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(studio-next): themes gallery`.

### Task 23: Guide book, README and the in-app Guide

**Files:**
- Create:
  - `studio-next/docs/guide/{01-setup,02-daily,03-new-order,04-photos,05-pieces-and-options,06-texts,07-export-and-printing,08-backup-import,09-themes,10-troubleshooting}.md`;
  - `studio-next/README.md`;
  - `src/app/(studio)/guide/[[...slug]]/page.tsx`, which reads the md files at build time and renders them with react-markdown and remark-gfm, with a left table of contents.
- Test: `src/app/(studio)/guide/guide.test.tsx`.

Steps:
- [ ] **Step 1:** Write the failing test.
  - The guide index lists all 10 chapters.
  - Chapter 05 mentions every theme by name and every core piece kind by its UI name.
  - Chapter 07 says to print at "Actual size", explains the 3 mm bleed and the banner's own 5 mm bleed, and the CMYK sample advice.
  - Chapter 08 mentions `project.json.bak` and "Download data and photos".
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Write the guide for Putri.
  - Use plain English and second person, the old studio README's style.
  - Take screenshots of the real app with Playwright into `studio-next/docs/guide/img/` and reference them.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `docs(studio-next): admin guide book`.

### Task 24: End-to-end flow and the UX polish pass

**Files:**
- Create: `test-print/e2e.test.js`.
- Modify: any components the pass finds lacking.

Steps:
- [ ] **Step 1:** Write the e2e test with Playwright against `next start`:
  - New couple → pick Hydrangea → fill the names and resepsi only → upload a fixture photo → Pieces: tick invitation, brochure and photo-prints, and choose the photo → Export → three PDFs are listed;
  - reload, and every value persists.
- [ ] **Step 2:** Run it. Fix failures.
- [ ] **Step 3:** Do the UX pass with screenshots at 1440 and 1024 px wide. Check:
  - empty states everywhere;
  - visible focus rings;
  - Enter and Escape in dialogs;
  - no layout shift when previews load;
  - consistent button wording ("Export", then "Exported");
  - tooltips for icon-only buttons.

  Fix what fails.
- [ ] **Step 4:** Run `bun run test && bun run test:print && bun run lint && bun run typecheck && bun run build`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(studio-next): end-to-end test and UX polish`.
