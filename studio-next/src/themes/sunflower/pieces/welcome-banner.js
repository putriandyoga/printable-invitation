// Pure ES module: usable from Node and the browser (only fit(root) touches the DOM, in the browser).
// Welcome banner: one large portrait page whose size comes from the options (trim in cm plus a
// bleed of its own, which the page already contains: the studio bleed option does not apply).
// Ported from wedding-banner-final.html: a 631 x 841 design canvas scaled uniformly (k) onto the
// trim size, SVG art with the text laid over it as HTML, parents auto-fitted by data-max.
// The banner keeps its own darker sunflower colours. All css is scoped under .wb-page.
import { fill, textVars, escHtml } from "../../../engine/text.js";
import { SYMBOLS, bouquet } from "../flora.js";

const DW = 631;
const DH = 841;
const f = (n) => Math.round(n * 100) / 100;

// The banner's sunflower pair (#D9A441 / #F6C945) instead of the others' (#F4B731 / #FFDB3D).
const BANNER_SYMBOLS = SYMBOLS.replace(/#F4B731/g, "#D9A441").replace(/#FFDB3D/g, "#F6C945");

const OPTIONS = [
  { key: "widthCm", label: "Width in cm", type: "number", default: 75, min: 5, max: 300 },
  { key: "heightCm", label: "Height in cm", type: "number", default: 100, min: 5, max: 300 },
  { key: "bleedMm", label: "Bleed in mm", type: "number", default: 5, min: 0, max: 50 },
];

const num = (v, d, lo, hi) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};

function optionsWithDefaults(given) {
  const o = given || {};
  return {
    widthCm: num("widthCm" in o ? o.widthCm : 75, 75, 5, 300),
    heightCm: num("heightCm" in o ? o.heightCm : 100, 100, 5, 300),
    bleedMm: num("bleedMm" in o ? o.bleedMm : 5, 5, 0, 50),
  };
}

// The page: trim size plus the bleed on every side.
export function paperFor(options) {
  const o = optionsWithDefaults(options);
  return { id: "banner", w: f(o.widthCm * 10 + 2 * o.bleedMm), h: f(o.heightCm * 10 + 2 * o.bleedMm) };
}

export const css = `
.wb-page { --cream: #fff8e7; --honey: #d9a441; --sage: #a8b58a; --olive: #68794d; --brown: #76543a;
  --f-serif: "Cormorant Garamond", Georgia, serif; --f-display: "Playfair Display", Georgia, serif;
  --f-script: "Dancing Script", "Brush Script MT", cursive; --f-ui: "DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  position: relative; overflow: hidden; background: #fff; color: var(--brown); font-family: var(--f-ui);
  line-height: 1.5; font-style: normal; font-weight: 400; text-align: left; }
.wb-page, .wb-page *, .wb-page *::before, .wb-page *::after { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.wb-page p, .wb-page h1 { margin: 0; }
.wb-page .design { position: absolute; left: 50%; top: 50%; width: 631mm; height: 841mm; transform-origin: 50% 50%; }
.wb-page .design::before { content: ""; position: absolute; inset: 32mm; border: 1.4mm solid var(--sage); border-radius: 12mm; z-index: 0; }
.wb-page .design::after { content: ""; position: absolute; inset: 41.6mm; border: 0.8mm dashed rgba(217, 164, 65, 0.8); border-radius: 8mm; z-index: 0; }
.wb-page .art { position: absolute; inset: 0; width: 631mm; height: 841mm; display: block; z-index: 1; }
.wb-page .t { position: absolute; left: 0; width: 631mm; text-align: center; transform: translateY(-50%); white-space: nowrap; line-height: 1; z-index: 2; }
.wb-page .t > span { display: inline-block; }
.wb-page .wscript { top: 140mm; font-family: var(--f-script); font-weight: 700; font-size: 50mm; color: var(--olive); }
.wb-page .families { top: 194mm; font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 29mm; letter-spacing: 0.08em; padding-left: 0.08em; color: var(--olive); }
.wb-page .name { font-family: var(--f-display); font-weight: 500; font-size: 72mm; letter-spacing: 0.01em; color: var(--brown); }
.wb-page .n1 { top: 297mm; }
.wb-page .n2 { top: 507mm; }
.wb-page .amp { top: 440mm; font-family: var(--f-script); font-weight: 700; font-size: 62mm; color: var(--honey); }
.wb-page .par { font-family: var(--f-display); font-weight: 500; font-size: 22mm; line-height: 1.28; letter-spacing: 0.01em; color: var(--brown); }
.wb-page .b2 { top: 373mm; }
.wb-page .g2 { top: 583mm; }
.wb-page .date { top: 697mm; font-family: var(--f-display); font-weight: 500; font-size: 30mm; letter-spacing: 0.12em; padding-left: 0.12em;
  font-variant-numeric: lining-nums; font-feature-settings: "lnum" 1; color: var(--brown); }
`;

const deco = (sym, x, y, w, rot, color, ratio) => {
  const h = ratio ? w / ratio : w;
  return `<use href="#${sym}" x="${x}" y="${y}" width="${w}" height="${f(h)}" style="color:${color}" transform="rotate(${rot} ${f(x + w / 2)} ${f(y + h / 2)})"/>`;
};

function artSvg() {
  const M = 14;
  const flowers =
    bouquet(M, M, 170) + bouquet(DW - M, DH - M, 170, { sx: -1, sy: -1 }) +
    bouquet(DW - M, M, 125, { sx: -1 }) + bouquet(M, DH - M, 125, { sy: -1 });
  const butterflies = deco("bfly", 535, 300, 36, 14, "#F5C6A5", 3 / 2) + deco("bfly", 60, 330, 32, -14, "#A8B58A", 3 / 2) + deco("bfly", 150, 772, 30, -14, "#A8B58A", 3 / 2);
  return `<svg class="art" viewBox="0 0 ${DW} ${DH}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${BANNER_SYMBOLS}${flowers}${butterflies}</svg>`;
}

// "Putri Sulung dari" over "Bapak Samsi dan Ibu Rusinah"; blank parts are left out.
function parentsLines(person, relationText, parentTexts, v) {
  const clean = (s) => String(s || "").trim();
  const [fatherT, motherT, and] = parentTexts;
  const relation = clean(person.relation).replace(/\s+(dari|of)$/i, ""); // the text adds the joining word
  const relationLine = relation ? clean(fill(relationText, { ...v, relation })) : "";
  const father = clean(person.father);
  const mother = clean(person.mother);
  const parts = [];
  if (father) parts.push(clean(fill(fatherT, { ...v, name: father })));
  if (mother) parts.push(clean(fill(motherT, { ...v, name: mother })));
  return [relationLine, parts.join(` ${clean(and)} `)].filter(Boolean);
}

const lines = (list) => list.map(escHtml).join("<br>");

function render(ctx) {
  const opt = optionsWithDefaults(ctx.options);
  const paper = paperFor(opt);
  const texts = ctx.texts || {};
  const v = textVars(ctx.project, ctx.lang);
  const couple = ctx.project.couple || {};
  const warnings = [];
  if (!v.DATE) warnings.push("No event date yet: the banner prints without a date");
  const relations = texts["banner.relations"] || ["{relation}", "{relation}"];
  const parentTexts = texts["banner.parents"] || ["{name}", "{name}", "&"];
  const brideLines = parentsLines(couple.bride || {}, relations[0], parentTexts, v);
  const groomLines = parentsLines(couple.groom || {}, relations[1] || relations[0], parentTexts, v);

  const trimW = opt.widthCm * 10;
  const trimH = opt.heightCm * 10;
  const k = Math.min(trimW / DW, trimH / DH).toFixed(5);
  const html =
    `<div class="wb-page" style="width:${paper.w}mm; height:${paper.h}mm">` +
    `<div class="design" style="transform:translate(-50%,-50%) scale(${k})">` +
    artSvg() +
    `<p class="t wscript"><span>${escHtml(fill(texts["banner.greeting"], v))}</span></p>` +
    `<p class="t families"><span>${escHtml(fill(texts["banner.families"], v))}</span></p>` +
    `<h1 class="t name n1"><span data-name>${escHtml(v.BRIDE)}</span></h1>` +
    `<p class="t par b2"><span data-max="510">${lines(brideLines)}</span></p>` +
    `<p class="t amp"><span>&amp;</span></p>` +
    `<h1 class="t name n2"><span data-name>${escHtml(v.GROOM)}</span></h1>` +
    `<p class="t par g2"><span data-max="510">${lines(groomLines)}</span></p>` +
    `<p class="t date"><span>${escHtml(v.DATE)}</span></p>` +
    `</div></div>`;
  return { pages: [{ w: paper.w, h: paper.h, html, label: "Welcome banner" }], warnings };
}

// Shrinks the elements of a group together when any is wider than its max mm.
function shrinkTogether(els, maxOf) {
  const MM = 96 / 25.4;
  let ratio = 1;
  for (const el of els) {
    el.parentNode.style.fontSize = "";
    const w = el.offsetWidth;
    const max = maxOf(el) * MM;
    if (w > max) ratio = Math.min(ratio, max / w);
  }
  if (ratio < 1) {
    for (const el of els) {
      const p = el.parentNode;
      p.style.fontSize = parseFloat(getComputedStyle(p).fontSize) * ratio + "px";
    }
  }
}

// Not in the source, which let a long name run off the banner: the two names share one size, and one
// wider than 440 mm (clear of the butterfly at the bride's right) shrinks both. Names that fit keep
// the source's 72 mm. (Two lines do not help: the groom's name is the longer one, and at the two
// lines' height it needs three.)
const fitNames = (root) => shrinkTogether([...root.querySelectorAll("[data-name]")], () => 440);

// Shrinks the two parent blocks together when either is wider than 510 mm (the source's fitText),
// then fits the names (fitNames).
export function fit(root) {
  shrinkTogether([...root.querySelectorAll("[data-max]")], (el) => parseFloat(el.getAttribute("data-max")));
  fitNames(root);
}

export default {
  id: "welcome-banner",
  kind: "welcome-banner",
  name: "Welcome banner",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: [{ id: "banner", w: 760, h: 1010 }],
  paperFor,
  bleed: "own",
  stocks: ["ivory"],
  options: OPTIONS,
  textKeys: ["banner.greeting", "banner.families", "banner.relations", "banner.parents"],
  css,
  render,
  fit,
};
