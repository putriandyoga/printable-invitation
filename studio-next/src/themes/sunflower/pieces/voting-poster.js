// Pure ES module: usable from Node and the browser (only fit(root) touches the DOM, in the browser).
// Voting poster: "Who is more...?" with two sticker columns (one per partner) and 4 to 8 questions.
// Ported from voting-poster.html. The art is drawn on a 297 x 420 grid and scaled to the paper. The
// page is HTML (the art is one inline SVG) so that fit(root) can shrink long questions like the
// source's textLength code. All css is scoped under .vp-page.
import { fill, textVars, escHtml } from "../../../engine/text.js";
import { SYMBOLS, corners, frame, divider, names, textLayout } from "../flora.js";
import { minFor } from "../wrap.js";

const W = 297;
const H = 420;
const CX = W / 2;
const f = (n) => Math.round(n * 100) / 100;

const PAPERS = [
  { id: "a4", w: 210, h: 297 },
  { id: "a3", w: 297, h: 420 },
  { id: "a2", w: 420, h: 594 },
];

// The longest a question may be before it is squeezed: 120 (column) - 6 - 31 (question text start), as in the source.
const MAX_QUESTION = 120 - 6 - 31;

export const css = `
.vp-page { position: relative; overflow: hidden; background: #fff; color: #76543a; line-height: 1.5; font-style: normal; font-weight: 400; text-align: left;
  font-family: "DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif; }
.vp-page, .vp-page *, .vp-page *::before, .vp-page *::after { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.vp-page .art { display: block; width: 100%; height: 100%; }
`;

// min: 7 pt on the chosen paper, in the grid's units (the poster is drawn 297 wide and scaled).
function posterSvg(t, v, min) {
  const m = 16;
  let s = frame(W, H, m) + corners(W, H, 62);
  s += `<text x="${CX}" y="81" text-anchor="middle" font-family="Dancing Script,cursive" font-weight="700" font-size="27" fill="#68794D">${escHtml(t.title)}</text>`;
  s += `<text x="${CX}" y="94" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-style="italic" font-weight="600" font-size="7.6" fill="#76543A">${escHtml(t.subtitle)}</text>`;
  s += divider(CX, 104, 40);

  // grid: question | bride | groom
  const q = t.questions;
  const L = 30;
  const bw = 74;
  const x1 = 120;
  const x2 = x1 + bw + 4;
  const top = 125;
  const bottom = 352;
  const rh = (bottom - top) / (q.length || 1);
  const bh = rh - 4;
  // a long name breaks onto two or three lines, up from the source's baseline into the room under
  // the divider, so it stays over its own column at 7 pt or more on the paper; the two headers
  // share the smaller of their sizes
  const heads = [[x1, String(t.col1).toUpperCase()], [x2, String(t.col2).toUpperCase()]].map(([x, label]) => [x, textLayout(label, 9, bw - 6, { ls: 0.8, min })]);
  const hs = Math.min(...heads.map(([, lay]) => lay.size));
  heads.forEach(([x, lay]) => {
    lay.lines.forEach((l, i) => {
      s += `<text x="${x + bw / 2}" y="${f(119 - (lay.lines.length - 1 - i) * hs * 1.12)}" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-weight="500" font-size="${hs}" letter-spacing="${f((0.8 * hs) / 9)}" fill="#76543A">${escHtml(l)}</text>`;
    });
  });
  q.forEach((text, i) => {
    const y = top + i * rh;
    const mid = y + bh / 2;
    s += `<use href="#sf" x="${f(L - 6.4)}" y="${f(mid - 2.6)}" width="5.2" height="5.2"/>`;
    s += `<text class="ql" x="${L + 1}" y="${f(mid + 3)}" font-family="Cormorant Garamond,Georgia,serif" font-style="italic" font-weight="600" font-size="10" fill="#76543A">${escHtml(text)}</text>`;
    [x1, x2].forEach((x) => {
      s += `<rect x="${x}" y="${f(y)}" width="${bw}" height="${f(bh)}" rx="3" fill="none" stroke="rgba(217,164,65,.85)" stroke-width=".3" stroke-dasharray="1.2 .9"/>`;
    });
  });

  // footer
  s += divider(CX, 364, 30);
  s += names(CX, 381, 11, v.BRIDE, v.GROOM, { amp: 13, ls: 0.8, maxW: W - 130, min });
  if (v.DATE)
    s += `<text x="${CX + 0.6}" y="391" text-anchor="middle" font-family="DM Sans,sans-serif" font-weight="700" font-size="3.8" letter-spacing="1.2" fill="#76543A">${escHtml(v.DATE)}</text>`;
  return `<svg class="art" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}</svg>`;
}

function render(ctx) {
  const texts = ctx.texts || {};
  const v = textVars(ctx.project, ctx.lang);
  const paper = (ctx.paper && ctx.paper.w && ctx.paper.h ? ctx.paper : PAPERS[1]);
  const warnings = [];
  const columns = (texts["votingPoster.columns"] || ["{bride}", "{groom}"]).map((c) => fill(c, v));
  const questions = (texts["votingPoster.questions"] || []).map((s) => fill(s, v)).filter((s) => s.trim()).slice(0, 8);
  const t = {
    title: fill(texts["votingPoster.title"], v),
    subtitle: fill(texts["votingPoster.subtitle"], v),
    questions,
    col1: columns[0] || "",
    col2: columns[1] || "",
  };
  if (!questions.length) warnings.push("The poster has no questions: add 4 to 8 lines to its questions text");
  else if (questions.length < 4) warnings.push("The poster looks empty with fewer than 4 questions");
  if (!v.DATE) warnings.push("No event date yet: the poster prints without a date");
  const html =
    `<div class="vp-page" style="width:${paper.w}mm; height:${paper.h}mm">` +
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${SYMBOLS}</svg>${posterSvg(t, v, minFor(W, paper.w))}</div>`;
  return { pages: [{ w: paper.w, h: paper.h, html, label: "Voting poster" }], warnings };
}

// Squeezes any question that is too long for its column, as the source page does (textLength).
export function fit(root) {
  for (const t of root.querySelectorAll(".ql")) {
    t.removeAttribute("textLength");
    t.removeAttribute("lengthAdjust");
    if (t.getComputedTextLength() > MAX_QUESTION) {
      t.setAttribute("textLength", MAX_QUESTION);
      t.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }
  }
}

export default {
  id: "voting-poster",
  kind: "extra",
  name: "Voting poster",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: PAPERS,
  defaultPaper: "a3",
  bleed: true,
  stocks: ["ivory"],
  options: [],
  textKeys: ["votingPoster.title", "votingPoster.subtitle", "votingPoster.questions", "votingPoster.columns"],
  css,
  render,
  fit,
};
