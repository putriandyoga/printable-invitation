// Node-only: PDF export through one shared Chromium, launched lazily.
import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const TIMEOUT_MS = 60000;
let browserPromise = null;

function getBrowser() {
  if (!browserPromise) {
    const p = chromium.launch();
    browserPromise = p;
    p.then((b) => b.on("disconnected", () => { if (browserPromise === p) browserPromise = null; }), () => { if (browserPromise === p) browserPromise = null; });
  }
  return browserPromise;
}

export async function closeBrowser() {
  const p = browserPromise;
  browserPromise = null;
  if (p) await p.then((b) => b.close(), () => {});
}

// Loads the print view at url, waits until it is ready and writes a PDF to outFile.
export async function exportPdf({ url, outFile }) {
  const browser = await getBrowser();
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(url, { timeout: TIMEOUT_MS });
    try {
      await page.waitForFunction(() => window.__printReady === true || typeof window.__printError === "string", null, { timeout: TIMEOUT_MS });
    } catch {
      throw new Error("The print view didn't finish loading: timeout");
    }
    const failure = await page.evaluate(() => window.__printError);
    if (typeof failure === "string") throw new Error(`The print view didn't finish loading: ${failure}`);
    const warnings = await page.evaluate(() => window.__printWarnings || []);
    await page.emulateMedia({ media: "print" });
    const buf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await fs.mkdir(path.dirname(outFile), { recursive: true });
    await fs.writeFile(outFile, buf);
    const pages = await page.evaluate(() => document.querySelectorAll("#out .page").length);
    return { pages, warnings };
  } finally {
    await context.close();
  }
}
