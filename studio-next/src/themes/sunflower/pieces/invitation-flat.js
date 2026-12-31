// Pure ES module: usable from Node and the browser (only fit(root) touches the DOM, in the browser).
// Flat invitation cards, ported from aa-undangan-bigger.html: a double-sided A5 card (148.5 x 210 mm),
// two side by side on A4 landscape or F4 (330 x 215, centred), or one per A5 page. Page 1 holds the
// fronts (guest label cover), page 2 the backs (announcement, location, families and the map);
// print duplex flipping on the short edge, then cut along the centre line. The page's css sections
// are copied verbatim (shared rules in invitation/parts.js); all css is scoped under .ivf / .inv.
import { fill, textVars, escHtml } from "../../../engine/text.js";
import { SYMBOLS, bouquetHtml } from "../flora.js";
import { css as partsCss, PIN_SYMBOL, NICKNAME_STYLES, NICKNAME_OPTION, frontCover, people, families, times, location, greeting } from "./invitation/parts.js";
import { fitText, placeNotes, fitFamilies, fitBack, fitCoverNames } from "./invitation/fit.js";
import { HOME_MARGIN, homeMarginOption, sheetLayout, sheetPaper, turnedNote } from "../../../engine/core/common.js";
import { cutMarks } from "../../../engine/core/layout.js";

const CARD_W = 148.5;
const CARD_H = 210;
const PAPERS = [
  { id: "a4", w: 297, h: 210 },
  { id: "f4", w: 330, h: 215 },
  { id: "a5", w: 148, h: 210 },
];

const OPTIONS = [
  NICKNAME_OPTION,
  { key: "guestLabelNumber", label: "Number on the guest label (optional)", type: "text", default: "" },
  homeMarginOption(),
];

const TEXT_KEYS = [
  "invitation.weddingOf", "invitation.amp", "invitation.kepada", "invitation.addressee", "invitation.apology",
  "invitation.bismillah", "invitation.salam", "invitation.openingPlain", "invitation.message", "invitation.messagePlain",
  "invitation.parents", "invitation.dengan", "invitation.when", "invitation.whenPlain", "invitation.akad", "invitation.resepsi",
  "invitation.time", "invitation.timeOpen", "invitation.timeRange", "invitation.closing", "invitation.wassalam",
  "invitation.location", "invitation.families",
];

function optionsWithDefaults(given) {
  const o = given || {};
  return {
    nicknameStyle: NICKNAME_STYLES.includes(o.nicknameStyle) ? o.nicknameStyle : "sticky",
    guestLabelNumber: o.guestLabelNumber == null ? "" : String(o.guestLabelNumber).trim(),
    homeMargin: o.homeMargin === true,
  };
}

// The rules that differ from the folded invitation, or exist only here (sheet, cut line, front
// cover box, the 5b back cover). Numbers as in the page.
const pieceCss = `
.ivf { --sw: 297mm; --sh: 210mm; position: relative; overflow: hidden; background: #fff; font-size: 16px; }
.ivf.paper-a5 { --sw: 148.5mm; }
.ivf.paper-f4 { --sw: 330mm; --sh: 215mm; }
.ivf .sheet { position: absolute; left: 0; top: 0; width: var(--sw); height: var(--sh); overflow: hidden; display: grid;
  grid-template-columns: repeat(auto-fit, 148.5mm); justify-content: center; align-content: center; background: #fff; }
.ivf .cut { position: absolute; left: 50%; top: 0; bottom: 0; margin-left: -0.125mm; border-left: 0.25mm dashed rgba(118, 84, 58, 0.5); z-index: 5; pointer-events: none; }
.ivf .cut::after { content: "CUT"; position: absolute; top: 2.5mm; left: 50%; translate: -50% 0; padding: 0.4mm 1.6mm; background: rgba(255, 255, 255, 0.92);
  border: 0.2mm solid rgba(118, 84, 58, 0.4); border-radius: 1mm; font: 700 2.2mm/1.2 var(--f-ui); letter-spacing: 0.3mm; color: var(--brown); }
.ivf .front { background: none; }
.ivf .guest-label { position: relative; flex: none; width: 64mm; height: 32mm; margin-top: 5mm; display: flex; align-items: center; justify-content: center;
  background: #fff; border: 0.4mm dotted var(--honey); }
.ivf .ann .dt { display: block; width: 112mm; white-space: nowrap; font-family: var(--f-display); font-weight: 700; color: var(--brown); line-height: 1.15; margin-top: 1.5mm; }
.ivf .cl1 { font-family: var(--f-serif); font-style: italic; font-weight: 500; font-size: 4.7mm; line-height: 1.3; color: var(--ink); }
.ivf .pc-in { height: 100%; display: grid; background: #fff; text-align: left; }
.ivf .pc-l .venue { display: block; font-family: var(--f-serif); font-weight: 700; font-size: 5.8mm; line-height: 1.1; color: var(--brown); white-space: nowrap; }
.ivf .pc-l .venue.wrap { white-space: normal; }
.ivf .pc-l .addr { font-family: var(--f-serif); font-weight: 600; line-height: 1.2; color: var(--ink); font-variant-numeric: lining-nums tabular-nums; font-feature-settings: "lnum" 1, "tnum" 1; }
.ivf .pc-l .lok { display: flex; align-items: center; }
.ivf .pc-l .lok svg { flex: none; }
.ivf .bq.xxs { width: 15mm; }
.ivf .bk { --k: 1; }
.ivf .bk .content { justify-content: flex-start; padding: 0; }
.ivf .bk-top { position: absolute; left: 15mm; right: 15mm; top: 12.5mm; height: 122mm; display: flex; flex-direction: column; align-items: center; justify-content: space-between; }
.ivf .bk .bismillah { font-size: calc(5.2mm * var(--k)); }
.ivf .bk .salam { margin-top: 1mm; width: 118mm; font-size: calc(4.1mm * var(--k)); }
.ivf .bk .msg { margin-top: 1.5mm; width: 104mm; font-size: calc(4mm * var(--k)); line-height: 1.26; }
.ivf .bk .couple { gap: 1.4mm; }
.ivf .bk .nm-wrap { width: 118mm; }
.ivf .bk .nm-wrap:not(.no-note):not(.hand-note) { padding-top: 5mm; }
.ivf .bk .nm-wrap.hand-note { padding-top: 8mm; }
.ivf .bk .pname { width: 118mm; font-size: calc(5.4mm * var(--k)); letter-spacing: 0.15mm; }
.ivf .bk .postit { font-size: 3.3mm; padding: 0.8mm 2.2mm 0.6mm; }
.ivf .bk .postit.pos-hand { font-size: 4.2mm; padding: 0; }
.ivf .bk .postit.pos-below { font-size: 3.4mm; padding: 0; }
.ivf .bk .parents { margin-top: 0.8mm; width: 118mm; font-size: calc(3.9mm * var(--k)); line-height: 1.22; }
.ivf .bk .dengan { font-size: calc(6.6mm * var(--k)); }
.ivf .bk .sched { font-size: calc(4mm * var(--k)); }
.ivf .bk .dt { margin-top: 0.8mm; font-variant-numeric: lining-nums tabular-nums; font-feature-settings: "lnum" 1, "tnum" 1; }
.ivf .bk .dt::after { width: 48mm; height: 0.8mm; margin-top: 0.8mm; }
.ivf .bk .times { width: 100mm; margin-top: 2mm; }
.ivf .bk .times .tm { margin-top: 0.6mm; }
.ivf .bk .closing { margin-top: 0; width: 118mm; }
.ivf .bk .cl1 { font-size: calc(3.9mm * var(--k)); line-height: 1.26; }
.ivf .bk .cl2 { margin-top: 1.2mm; font-size: calc(4.1mm * var(--k)); }
.ivf .bk-bot { position: absolute; left: 17mm; right: 17mm; top: 136.5mm; height: 61mm; display: flex; }
.ivf .bk .postcard { flex: 1; width: 100%; height: 100%; padding: 1.5mm; border: 0.25mm solid var(--brown); }
.ivf .bk .pc-in { height: 100%; grid-template-columns: 46mm minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); text-align: left; background: #fff; }
.ivf .bk .pc-in.nomap { grid-template-columns: minmax(0, 1fr); }
.ivf .bk .pc-l { padding: 2mm 1.5mm 2mm 3mm; display: flex; flex-direction: column; justify-content: center; min-width: 0; min-height: 0; }
.ivf .bk .pc-l .lok { gap: 1mm; font-size: 3.2mm; letter-spacing: 0.4mm; }
.ivf .bk .pc-l .lok svg { width: 3.4mm; height: 3.4mm; }
.ivf .bk .pc-l .venue { margin-top: 1.2mm; line-height: 1.12; }
.ivf .bk .pc-l .addr { margin-top: 1mm; font-size: 2.9mm; line-height: 1.2; }
.ivf .bk .mapbox { position: relative; margin: 1.2mm; min-height: 0; overflow: hidden; background: #fff; border: 0.25mm solid var(--sage); border-radius: 1mm; }
.ivf .bk .mapbox img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; object-fit: cover; }
.ivf .bk .tm-block { margin: 2mm 0 0; padding-top: 1.8mm; border-top: 0.3mm dashed var(--sage); width: 100%; flex: 0 1 auto; min-height: 0;
  display: flex; flex-direction: column; align-items: flex-start; }
.ivf .bk .tm-block.over { outline: 0.4mm dashed #c0392b; outline-offset: 0.5mm; }
.ivf .bk .tm-head { margin: 0; font-family: var(--f-display); font-style: italic; font-weight: 500; color: var(--brown); font-size: 2.9mm; line-height: 1.15; text-align: left; }
.ivf .bk .tm-list { list-style: none; padding: 0; margin: 1.2mm 0 0; width: 100%; display: flex; flex-direction: column; gap: 1mm; }
.ivf .bk .tm-list li { position: relative; padding-left: 2.4mm; font-family: var(--f-serif); font-weight: 600; color: var(--ink); font-size: var(--tm-size, 3mm);
  line-height: 1.15; text-align: left; }
.ivf .bk .tm-list li::before { content: ""; position: absolute; left: 0; top: 0.5em; width: 1.1mm; height: 1.1mm; border-radius: 50%; background: var(--peach); }
.ivf .bk-bot.solo .pc-l .lok { font-size: 3.6mm; letter-spacing: 0.5mm; }
.ivf .bk-bot.solo .pc-l .addr { font-size: 3.4mm; }
@media print {
  .ivf .bk .tm-block.over { outline: 0; }
  .ivf .cut::after { display: none; }
}
`;

export const css = partsCss + pieceCss;

function backCard(ctx, t, v, opt) {
  const { project, texts } = ctx;
  const g = greeting(project, texts, v);
  const events = project.events || [];
  const venueEvent = events.find((e) => e && e.type === "resepsi") || events[events.length - 1] || {};
  const fam = families(project.families, texts, v);
  const loc = location(venueEvent, ctx.assetUrl, texts, v, { withFamilies: !!fam });
  const line = (cls, text) => (text ? `<p class="${cls}">${escHtml(text)}</p>` : "");
  return `<div class="panel ann bk">` +
    bouquetHtml("xs", "tl") + bouquetHtml("xs", "tr") + bouquetHtml("xxs", "bl") + bouquetHtml("xxs", "br") +
    `<div class="content"><div class="bk-top">` +
    `<div class="grp">${line("bismillah script", g.bismillah)}${line("salam", g.salam)}${line("msg", g.message)}</div>` +
    people(project, texts, v, opt.nicknameStyle) +
    `<div class="grp">${line("sched", g.when)}` +
    (v.dayDate ? `<p class="dt" data-fit data-max="5.2" data-min="4">${escHtml(v.dayDate)}</p>` : "") +
    times(events, ctx.lang, texts, v) + `</div>` +
    `<div class="closing">${line("cl1", t.closing)}${line("cl2", g.wassalam)}</div>` +
    `</div>` +
    `<div class="bk-bot${fam ? "" : " solo"}"><div class="postcard"><div class="pc-in${loc.map ? "" : " nomap"}">` +
    `<div class="pc-l">${loc.text}${fam}</div>${loc.map}` +
    `</div></div></div>` +
    `</div></div>`;
}

function render(ctx) {
  const opt = optionsWithDefaults(ctx.options);
  const texts = ctx.texts || {};
  const v = textVars(ctx.project, ctx.lang);
  const paper = PAPERS.find((p) => ctx.paper && p.id === ctx.paper.id) || PAPERS[0];
  const warnings = [];
  if (!v.dayDate) warnings.push("No event date yet: the cards print without a date");
  const t = {};
  for (const k of ["weddingOf", "amp", "kepada", "addressee", "apology", "closing"]) t[k] = fill(texts["invitation." + k], v);

  // With the home-printer margin: the card centred on the paper turned upright, inside the margin,
  // with crop marks (two cards no longer fit side by side). The A5 page has no room for one.
  const margin = opt.homeMargin && paper.id !== "a5";
  if (opt.homeMargin && !margin) warnings.push("An A5 page has no room for a white margin: choose A4 or F4 to leave one");
  const lay = margin
    ? sheetLayout({ PW: paper.w, PH: paper.h, cw: CARD_W, ch: CARD_H, cols: 2, rows: 1, margin: HOME_MARGIN })
    : { PW: paper.w, PH: paper.h, per: paper.id === "a5" ? 1 : 2, turned: false };
  const cards = lay.per;
  const cut = cards === 2 && !margin ? '<i class="cut"></i>' : "";
  const marks = margin
    ? `<svg class="marks" viewBox="0 0 ${lay.PW} ${lay.PH}" style="position:absolute; left:0; top:0; width:${lay.PW}mm; height:${lay.PH}mm; z-index:6" aria-hidden="true">` +
      cutMarks(lay.PW, lay.PH, CARD_W, CARD_H, lay.cols, lay.rows, HOME_MARGIN) + "</svg>"
    : "";
  const size = margin ? `; --sw:${lay.PW}mm; --sh:${lay.PH}mm` : "";
  const sheet = (card) =>
    `<div class="inv ivf paper-${paper.id}" style="width:${lay.PW}mm; height:${lay.PH}mm${size}">` +
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${SYMBOLS}${PIN_SYMBOL}</svg>` +
    `<div class="sheet">${card.repeat(cards)}${cut}</div>${marks}</div>`;
  // one card centred on an upright sheet turns over on its long edge, as a book does
  const flip = lay.turned ? "long" : "short";
  const note = margin ? turnedNote(lay) : "";
  const pages = [
    { w: lay.PW, h: lay.PH, html: sheet(frontCover(t, v, opt.guestLabelNumber)), label: `Front (guest label)${note}` },
    { w: lay.PW, h: lay.PH, html: sheet(backCard({ ...ctx, texts }, t, v, opt)), label: `Back (print flipping on the ${flip} edge)${note}`, duplex: flip },
  ];
  return { pages, warnings };
}

// The page's fitText(), placeNotes(), fitFamilies() and fitBack(), in that order; first
// fitCoverNames(), an addition that only acts when the cover's names would not fit (long names).
export function fit(root) {
  fitCoverNames(root);
  fitText(root);
  placeNotes(root);
  fitFamilies(root);
  fitBack(root);
}

export default {
  id: "invitation-flat",
  kind: "invitation",
  name: "Invitation, flat cards",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: PAPERS,
  // the sheet the PDF really prints on: with the margin, the A4 or F4 paper turned upright
  sheetFor: (paper, options) => (options.homeMargin === true && paper.id !== "a5"
    ? sheetPaper(paper, sheetLayout({ PW: paper.w, PH: paper.h, cw: CARD_W, ch: CARD_H, cols: 2, rows: 1, margin: HOME_MARGIN }))
    : paper),
  bleed: false,
  stocks: ["ivory"],
  options: OPTIONS,
  textKeys: TEXT_KEYS,
  css,
  render,
  fit,
};
