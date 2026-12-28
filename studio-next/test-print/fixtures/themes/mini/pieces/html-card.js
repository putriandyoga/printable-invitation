// Fixture (ported from studio/test/fixtures/themes/mini): an HTML piece with its own css and a
// fit hook. Loaded in the browser from the test's static server, so the import is by URL path.
import { escHtml } from "/src/engine/text.js";

const COLORS = ["#ff0000", "#0000ff"];

const htmlCard = {
  id: "html-card",
  name: "HTML card",
  kind: "extra",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["en", "id"] },
  papers: [{ id: "a6", w: 105, h: 148 }],
  bleed: true,
  stocks: ["white"],
  options: [],
  textKeys: ["greeting"],
  css: ".card{position:relative;width:105mm;height:148mm;overflow:hidden}" +
    ".card h1{color:rgb(0, 128, 0);margin:0;font:6mm serif}" +
    ".swatch{position:absolute;left:10mm;top:60mm;width:40mm;height:40mm;display:block}",
  // Counts its calls and notes the font status and laid-out width, so the test can see when it ran.
  fit(root) {
    for (const el of root.querySelectorAll("[data-fit]")) {
      el.dataset.calls = String(Number(el.dataset.calls || 0) + 1);
      el.dataset.fonts = root.ownerDocument.fonts.status;
      el.dataset.width = String(el.clientWidth);
    }
  },
  render(ctx) {
    const name = escHtml(ctx.project.couple.bride.short);
    const photo = ctx.project.photos[0];
    const pages = COLORS.map((color, i) => ({
      w: 105,
      h: 148,
      html:
        (i === 0 ? "<style>p{color:red}</style>" : "") +
        `<div class="card"><h1 data-fit>${escHtml(ctx.texts.greeting)} ${name}</h1><p>Page ${i + 1}</p>` +
        `<svg class="swatch" viewBox="0 0 10 10"><defs><linearGradient id="g"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="${color}"/></linearGradient></defs>` +
        `<rect width="10" height="10" fill="url(#g)"/></svg>` +
        (i === 0 && photo ? `<img src="${escHtml(ctx.assetUrl(photo))}" alt="">` : "") +
        `</div>`,
    }));
    return { pages, warnings: [] };
  },
};

export default htmlCard;
