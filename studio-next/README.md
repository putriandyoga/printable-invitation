# Print studio (studio-next)

Admin-only wedding stationery studio: pick a theme, enter a couple once, export every piece as print-ready PDF (RGB, plus CMYK with Ghostscript). Next.js 16, React 19, TypeScript, Bun. Each couple is a JSON file on disk.

How to use it: the [admin guide](docs/guide/01-setup.md), also on the Guide page in the app.

## Quick start

Needs Bun 1.4, Node.js 20.9 or newer and, for CMYK, Ghostscript.

```sh
bun install
bunx playwright install chromium   # once, for PDF export
bun run dev                        # http://localhost:3000
```

On Windows: `setup.bat` once, then `start.bat`, which runs `node scripts/start.mjs`: it builds when there is no build or the sources changed since the last one (a fingerprint in `.next/studio-sources.sha1`), starts `next start`, and opens the browser once the studio answers (`--no-open` or `STUDIO_NO_OPEN=1` to skip that).

## Environment

| Variable | Default | Use |
| --- | --- | --- |
| `DATA_DIR` | `../studio-data` | Where couples are stored (shared with the old `studio/`) |
| `PORT` | `3000` | Server port. The host guard accepts local addresses on this port only |
| `ALLOWED_HOSTS` | none | Extra allowed `Host` values, comma separated |
| `TRUST_PROXY` | off | `1` behind a reverse proxy that sets `X-Forwarded-Host` |
| `GHOSTSCRIPT` | auto | Path to Ghostscript, or `none` to turn CMYK off |
| `STUDIO_INTERNAL_URL` | `http://127.0.0.1:$PORT` | Address the PDF browser uses to reach the print route |

There is no login. See "Later: putting the studio online" in the guide before hosting.

## Folder map

| Path | What it holds |
| --- | --- |
| `src/app` | Pages, `api/` route handlers, `print/` route |
| `src/components`, `src/hooks`, `src/services`, `src/stores` | UI and data layer |
| `src/server` | Project store, export, Ghostscript, guide reader |
| `src/engine` | Render engine and the core pieces (plain JS) |
| `src/themes` | The ten themes; [how to add one](src/themes/README.md) |
| `public/themes` | Fonts (with licences) and theme previews |
| `test-print` | Browser print, parity and theme checks |
| `scripts` | `new-theme.mjs`, `theme-sheet.mjs` |
| `docs/guide` | The guide and its screenshots |

## Saving

The couple's page saves as you type (`src/hooks/useSaveProject.ts`): 800 ms after the last edit, at once (as a keepalive request) when the tab is hidden, and before a link to another page. Until a save lands, the edit is also kept in the browser's `localStorage`, one draft per tab (`studio:draft:<id>:<tab>`), with the saved copy the edits started from and the couple's `createdAt`. A tab clears only its own draft. Opening the couple shows "Restore unsaved edits?" for the newest draft another tab left, moved to `studio:held:<id>:<tab>` while it is offered. Restore merges it field by field (`mergeDraft`): only what the draft changed against its base, and not where the current copy changed the same field since; the PUT is the current copy plus those changes, with its own `updatedAt`. A draft the saved copy already holds (the keepalive save landed), or one for an earlier couple with the same folder, is dropped without asking.

## Checks

```sh
bun run test         # Vitest
bun run test:print   # builds, then checks printing in Chromium (needs python3 with pypdfium2 and Pillow)
bun run lint
bun run typecheck
bun run build
```

`test:print` compares Sunflower against the original pages in the old `studio/` sources. Copy those into `test-print/fixtures` before retiring `studio/`.
