// Node only: PDF export through one shared Chromium, launched lazily, plus the Ghostscript CMYK
// copy. Ported from the old studio's server/export.js and the export route of server/api.js.
import fs from "node:fs/promises";
import path from "node:path";
import type { Browser } from "playwright";
import { ProjectError } from "../engine/project.js";
import { noBleedReason, optionsWithDefaults, paperOf, pieceEntry, sheetOf } from "../engine/options.js";
import { pieceWarnings } from "../engine/warnings.js";
import { getTheme } from "../themes/registry";
import type { Paper, PieceModule, Project, ThemeEntry } from "../themes/types";
import { config } from "./config";
import { ghostscriptPath, toCmyk } from "./ghostscript";
import { projectDir } from "./paths";
import { getStore } from "./projects";

const TIMEOUT_MS = 60000;
const IDLE_CLOSE_MS = 5 * 60 * 1000;

// ---- the shared browser ---------------------------------------------------------------------

/** Said instead of Playwright's own error when its Chromium was never downloaded. */
export const BROWSER_MISSING = "The PDF maker isn't installed yet. Run setup.bat again, or run bunx playwright install chromium in the studio-next folder, then export once more.";

export class BrowserMissingError extends Error {
  code = "browser_missing" as const;
  constructor() {
    super(BROWSER_MISSING);
  }
}

// Playwright says "Executable doesn't exist at …" and asks for `playwright install`.
export function launchError(e: unknown): unknown {
  const msg = e instanceof Error ? e.message : String(e);
  return /Executable doesn't exist|playwright install|download new browsers/i.test(msg) ? new BrowserMissingError() : e;
}

type BrowserState = { promise: Promise<Browser> | null; idle: ReturnType<typeof setTimeout> | null; hooked: boolean };
// On globalThis so a dev reload of this module doesn't leak a second Chromium.
const g = globalThis as typeof globalThis & { __studioBrowser?: BrowserState };
const state: BrowserState = (g.__studioBrowser ??= { promise: null, idle: null, hooked: false });

function hookShutdown() {
  if (state.hooked) return;
  state.hooked = true;
  const close = () => void closeBrowser();
  process.once("SIGINT", close);
  process.once("SIGTERM", close);
  process.once("beforeExit", close);
}

async function getBrowser(): Promise<Browser> {
  if (state.idle) clearTimeout(state.idle);
  state.idle = null;
  if (!state.promise) {
    hookShutdown();
    const { chromium } = await import("playwright");
    const p = chromium.launch().catch((e: unknown) => {
      throw launchError(e);
    });
    state.promise = p;
    p.then(
      (b) => b.on("disconnected", () => { if (state.promise === p) state.promise = null; }),
      () => { if (state.promise === p) state.promise = null; },
    );
  }
  return state.promise;
}

function closeLater() {
  if (state.idle) clearTimeout(state.idle);
  state.idle = setTimeout(() => void closeBrowser(), IDLE_CLOSE_MS);
  state.idle.unref?.();
}

export async function closeBrowser() {
  if (state.idle) clearTimeout(state.idle);
  state.idle = null;
  const p = state.promise;
  state.promise = null;
  if (p) await p.then((b) => b.close(), () => {});
}

// Loads the print view at url, waits until it is ready and writes a PDF to outFile.
export async function exportPdf({ url, outFile }: { url: string; outFile: string }): Promise<{ pages: number; warnings: string[] }> {
  const browser = await getBrowser();
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(url, { timeout: TIMEOUT_MS });
    try {
      await page.waitForFunction(
        () => {
          const w = window as unknown as { __printReady?: unknown; __printError?: unknown };
          return !!w.__printReady || typeof w.__printError === "string";
        },
        null,
        { timeout: TIMEOUT_MS },
      );
    } catch {
      throw new Error("The print view didn't finish loading: timeout");
    }
    const failure = await page.evaluate(() => (window as unknown as { __printError?: string }).__printError);
    if (typeof failure === "string") throw new Error(`The print view didn't finish loading: ${failure}`);
    const ready = await page.evaluate(() => (window as unknown as { __printReady: { warnings?: string[] } }).__printReady);
    const warnings = Array.isArray(ready?.warnings) ? ready.warnings.filter((w) => typeof w === "string") : [];
    await page.emulateMedia({ media: "print" });
    const buf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await fs.mkdir(path.dirname(outFile), { recursive: true });
    await fs.writeFile(outFile, buf);
    const pages = await page.evaluate(() => document.querySelectorAll("#out .page").length);
    return { pages, warnings };
  } finally {
    await context.close();
    closeLater();
  }
}

// ---- what to export -------------------------------------------------------------------------

// paper: what the print view is asked for; sheet: the paper as the PDF really prints it (turned by the
// white margin for home printers), which names the file.
export type ExportPlan = { theme: ThemeEntry; piece: PieceModule; paper: Paper; sheet: Paper; bleed: boolean };

// Checks one piece of a project can be exported as asked; the messages are the old studio's.
// bleed: true on a piece without bleed (most are printed several to a sheet) is refused; a piece with its own bleed
// ("own", the banner) ignores the studio bleed.
export function planExport(project: Project, { pieceId, paperId, bleed = false }: { pieceId: string; paperId?: string; bleed?: boolean }): ExportPlan {
  const theme = getTheme(project.themeId);
  if (!theme) throw new ProjectError(`The theme ${project.themeId} isn't installed`);
  const piece = theme.pieces.find((p) => p.id === pieceId);
  if (!piece) throw new ProjectError(`Unknown piece ${pieceId}`);
  const wanted = paperId || paperOf(piece, project);
  // a piece with paperFor sizes its own page from its saved options
  const paper = typeof piece.paperFor === "function"
    ? piece.paperFor(optionsWithDefaults(piece, pieceEntry(project, piece.id).options))
    : piece.papers.find((p) => p.id === wanted);
  if (!paper || (typeof piece.paperFor === "function" && wanted !== paper.id)) {
    throw new ProjectError(`${piece.name} can't be printed on paper ${wanted}`);
  }
  if (bleed && !piece.bleed) throw new ProjectError(`${piece.name} is ${noBleedReason(piece)}, so it has no bleed option`);
  const sheet = sheetOf(piece, paper, optionsWithDefaults(piece, pieceEntry(project, piece.id).options));
  return { theme, piece, paper, sheet, bleed: !!bleed && piece.bleed !== "own" };
}

const z = (n: number) => String(n).padStart(2, "0");
export const stampOf = (now: Date) => `${now.getFullYear()}${z(now.getMonth() + 1)}${z(now.getDate())}-${z(now.getHours())}${z(now.getMinutes())}`;

// <piece>-<paper>-<yyyymmdd-hhmm>[-bleed].pdf, with -2, -3 ... when that name is taken.
export async function exportName(dir: string, { pieceId, paperId, bleed, now = new Date() }: { pieceId: string; paperId: string; bleed: boolean; now?: Date }) {
  const stem = `${pieceId}-${paperId}-${stampOf(now)}${bleed ? "-bleed" : ""}`;
  const taken = async (n: string) => (await fs.access(path.join(dir, n)).then(() => true, () => false))
    || (await fs.access(path.join(dir, n.replace(/\.pdf$/, "-cmyk.pdf"))).then(() => true, () => false));
  let name = `${stem}.pdf`;
  for (let n = 2; await taken(name); n++) name = `${stem}-${n}.pdf`;
  return name;
}

// The address the print view is loaded from by the server's own Chromium.
export function internalBaseUrl(env: Record<string, string | undefined> = process.env) {
  if (env.STUDIO_INTERNAL_URL) return env.STUDIO_INTERNAL_URL.replace(/\/$/, "");
  return `http://127.0.0.1:${env.PORT || "3000"}`;
}

export function printUrl(base: string, { projectId, pieceId, paperId, bleed }: { projectId: string; pieceId: string; paperId: string; bleed: boolean }) {
  const q = new URLSearchParams({ paper: paperId, bleed: bleed ? "1" : "0" });
  return `${base}/print/${encodeURIComponent(projectId)}/${encodeURIComponent(pieceId)}?${q}`;
}

// One export at a time: Chromium pages are heavy, and unique file names stay unique.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
}

export type ExportResult = { files: string[]; warnings: string[] };

// Exports one piece: the RGB PDF, plus a -cmyk.pdf copy when asked and Ghostscript is there.
// files are relative to the couple's folder ("exports/<name>").
export function exportPiece({ projectId, pieceId, paperId, bleed = false, cmyk = false }: {
  projectId: string; pieceId: string; paperId?: string; bleed?: boolean; cmyk?: boolean;
}): Promise<ExportResult> {
  return serial(async () => {
    const project = await getStore().get(projectId);
    const plan = planExport(project, { pieceId, paperId, bleed });
    const dir = path.join(projectDir(config.dataDir, project.id), "exports");
    await fs.mkdir(dir, { recursive: true });
    const name = await exportName(dir, { pieceId: plan.piece.id, paperId: plan.sheet.id, bleed: plan.bleed });
    const result = await exportPdf({
      url: printUrl(internalBaseUrl(), { projectId: project.id, pieceId: plan.piece.id, paperId: plan.paper.id, bleed: plan.bleed }),
      outFile: path.join(dir, name),
    });
    const files = [`exports/${name}`];
    const warnings = [...pieceWarnings(plan.piece, project), ...result.warnings];
    if (cmyk) {
      const gs = ghostscriptPath();
      if (!gs) warnings.push("CMYK needs Ghostscript, which isn't installed. The RGB PDF was saved.");
      else {
        const cmykName = name.replace(/\.pdf$/, "-cmyk.pdf");
        try {
          await toCmyk(gs, path.join(dir, name), path.join(dir, cmykName));
          files.push(`exports/${cmykName}`);
        } catch (e) {
          await fs.rm(path.join(dir, cmykName), { force: true });
          warnings.push(`CMYK conversion failed: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }
    return { files, warnings: [...new Set(warnings)] };
  });
}
