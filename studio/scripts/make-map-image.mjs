// Builds the venue map fixtures: the map a source page draws as inline SVG (#mapTpl), as the PNG a
// couple would upload for event.map.
//   flat (default): studio/test/fixtures/putri-yoga-map.png, the back card's map box of aa-undangan-bigger.html
//   v1:             studio/test/fixtures/putri-yoga-map-v1.png, the inside location card's map box of invitation-v1.html
// The page is opened in Chromium with the theme fonts (Google Fonts requests are served from the
// theme's local files), switched to actual size with both sides shown, and the template is drawn
// alone at the size of the page's map box (cropped as the page crops it) and captured at 300 dpi.
// Run once: node studio/scripts/make-map-image.mjs [flat|v1]
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const studio = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = path.join(studio, "..");
const fontsDir = path.join(studio, "themes", "sunflower");
const TARGETS = {
  flat: { page: "aa-undangan-bigger.html", both: '#viewTabs [data-view="both"]', box: ".bk .mapbox svg", file: "putri-yoga-map.png" },
  v1: { page: "invitation-v1.html", both: '.tabs [data-view="both"]', box: "#insideMap svg", file: "putri-yoga-map-v1.png" },
};
const target = TARGETS[process.argv[2] || "flat"];
if (!target) throw new Error(`unknown target ${process.argv[2]}: use ${Object.keys(TARGETS).join(" or ")}`);
const out = path.join(studio, "test", "fixtures", target.file);
const DPI = 300;

const localCss = (await fs.readFile(path.join(fontsDir, "fonts.css"), "utf8")).replace(/url\("fonts\//g, 'url("https://fonts.gstatic.com/local/');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  await page.route(/^https?:\/\//, async (route) => {
    const url = new URL(route.request().url());
    if (url.host === "fonts.googleapis.com") return route.fulfill({ contentType: "text/css", body: localCss });
    if (url.host === "fonts.gstatic.com" && url.pathname.startsWith("/local/")) {
      const body = await fs.readFile(path.join(fontsDir, "fonts", path.basename(url.pathname)));
      return route.fulfill({ contentType: "font/woff2", headers: { "Access-Control-Allow-Origin": "*" }, body });
    }
    return route.abort();
  });
  await page.goto("file://" + path.join(repoRoot, target.page));
  await page.evaluate(async () => {
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
    await document.fonts.ready;
  });
  await page.click(target.both);
  await page.click("#zoomBtn");
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  // The map box's size on the back card; the template is then drawn alone (no box border) at that
  // size in 300 dpi pixels, 1 css px per image pixel, so the capture is exactly the box.
  const box = await page.evaluate(({ dpi, sel }) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    const px = (v) => Math.round((v * dpi) / 96);
    const size = { width: px(r.width), height: px(r.height), mmW: (r.width * 25.4) / 96, mmH: (r.height * 25.4) / 96 };
    const holder = document.createElement("div");
    holder.id = "mapShot";
    holder.style.cssText = `position:fixed; left:0; top:0; z-index:99999; width:${size.width}px; height:${size.height}px; background:#fff`;
    holder.innerHTML = document.getElementById("mapTpl").innerHTML;
    const svg = holder.firstElementChild;
    svg.style.cssText = "position:absolute; inset:0; width:100%; height:100%; display:block";
    document.body.appendChild(holder);
    return size;
  }, { dpi: DPI, sel: target.box });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await fs.mkdir(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: box.width, height: box.height }, animations: "disabled" });
  console.log(`wrote ${out}: ${box.width} x ${box.height} px (${box.mmW.toFixed(2)} x ${box.mmH.toFixed(2)} mm at ${DPI} dpi)`);
} finally {
  await browser.close();
}
