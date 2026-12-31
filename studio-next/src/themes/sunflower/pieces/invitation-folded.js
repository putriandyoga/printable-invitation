// Pure ES module: usable from Node and the browser (only fit(root) touches the DOM, in the browser).
// Folded invitation, ported from invitation-v1.html: one A4 landscape sheet holds two A5 portrait
// panels (148.5 x 210 mm) a side. Page 1 is the outside [back cover | front cover] (swapOutside
// flips them), page 2 the inside [announcement | location card and closing]; print duplex flipping
// on the short edge, then fold in half. The back cover carries the initials seal (or a quote) and
// the families. The page's css is copied verbatim (shared rules in invitation/parts.js), scoped
// under .ivv / .inv.
import { fill, textVars, escHtml } from "../../../engine/text.js";
import { SYMBOLS, bouquetHtml } from "../flora.js";
import { css as partsCss, PIN_SYMBOL, NICKNAME_STYLES, NICKNAME_OPTION, frontCover, people, families, times, location, greeting } from "./invitation/parts.js";
import { fitText, placeNotes, fitFamiliesFolded, fitQuote, fitAnnouncement, fitCoverNames } from "./invitation/fit.js";

const PAPERS = [{ id: "a4", w: 297, h: 210 }];
const BACK_COVERS = ["minimalist", "quote"];
const QUOTE = "You are my sunshine, my only sunshine.";

const OPTIONS = [
  { key: "backCover", label: "Back cover", type: "choice", default: "minimalist",
    choices: [{ value: "minimalist", label: "Initials" }, { value: "quote", label: "Quote" }] },
  { key: "quote", label: "Quote on the back cover", type: "text", default: QUOTE },
  { key: "swapOutside", label: "Guest label on the left, initials on the right", type: "bool", default: false },
  NICKNAME_OPTION,
  { key: "guestLabelNumber", label: "Number on the guest label (optional)", type: "text", default: "" },
];

const TEXT_KEYS = [
  "invitation.weddingOf", "invitation.amp", "invitation.kepada", "invitation.addressee", "invitation.apology",
  "invitation.bismillah", "invitation.salam", "invitation.openingPlain", "invitation.message", "invitation.messagePlain",
  "invitation.parents", "invitation.dengan", "invitation.when", "invitation.whenPlain", "invitation.akad", "invitation.resepsi",
  "invitation.time", "invitation.timeOpen", "invitation.timeRange", "invitation.closing", "invitation.wassalam",
  "invitation.location", "invitation.qrCaption", "invitation.qrPlaceholder", "invitation.families",
];

function optionsWithDefaults(given) {
  const o = given || {};
  return {
    backCover: BACK_COVERS.includes(o.backCover) ? o.backCover : "minimalist",
    quote: o.quote == null ? QUOTE : String(o.quote),
    swapOutside: o.swapOutside === true,
    nicknameStyle: NICKNAME_STYLES.includes(o.nicknameStyle) ? o.nicknameStyle : "sticky",
    guestLabelNumber: o.guestLabelNumber == null ? "" : String(o.guestLabelNumber).trim(),
  };
}

// The page's #sprig symbol (buildSymbols(): a botanical line-drawing sprig, drawn in currentColor).
const SPRIG_SYMBOL = (() => {
  const st = 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  const leaf = "M0 0C5 -9 17 -12 25 -7C18 -1 8 3 0 0Z";
  const leaves = [[84, 1], [66, -1], [50, 1], [34, -1], [20, 1]].map(([y, dir], n) => {
    const sc = 1 - n * 0.1;
    return `<path d="${leaf}" transform="translate(30 ${y}) scale(${dir * sc} ${sc}) rotate(-28)" ${st}/>`;
  });
  return `<defs><symbol id="sprig" viewBox="0 0 60 100"><path d="M30 98C27 72 33 40 30 8" ${st}/>${leaves.join("")}` +
    `<path d="M30 8C27 3 29 0 30 -1 32 1 33 4 30 8Z" transform="translate(0 3)" ${st}/></symbol></defs>`;
})();

// The page's rules that are not in parts.css (sections 3 and 5), verbatim, under .ivv. Section 2
// (screen UI), the screen-only helpers and the unused rules (old logo, sprigs row, without-families
// finish art) are left out; the map is an image (object-fit: cover = the svg's xMidYMid slice).
// Additions: .pc-in.nomap (no map: the location text centred in the card) and the announcement's
// zoom by --k (1 unless fitAnnouncement shrinks an overflowing announcement).
const pieceCss = `
.ivv { position: relative; overflow: hidden; background: #fff; font-size: 16px; }
.ivv .sheet { position: absolute; left: 0; top: 0; width: 297mm; height: 210mm; overflow: hidden; display: grid; grid-template-columns: 148.5mm 148.5mm; background: #fff; }
.ivv .back .content { justify-content: center; padding: 0 12mm; }
.ivv .bc-min, .ivv .bc-quote { position: relative; width: 98mm; height: 98mm; margin-top: -10mm; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.ivv .bc-min .orn-svg, .ivv .bc-quote .orn-svg { position: absolute; pointer-events: none; }
.ivv .bc-min .mono-min { position: relative; width: 84mm; text-align: center; white-space: nowrap; font-family: var(--f-display); font-style: italic; font-weight: 500;
  color: var(--brown); line-height: 1.05; letter-spacing: 0.5mm; }
.ivv .bc-min .mono-min .amp { font-family: var(--f-script); font-style: normal; font-weight: 600; font-size: 0.62em; color: var(--honey); padding: 0 1.5mm; vertical-align: 0.08em; }
.ivv .bc-quote .qcard { position: relative; width: 74mm; padding: 9mm 6mm 8mm; background: #ffffff; border: 0.2mm solid rgba(118, 84, 58, 0.25);
  box-shadow: 0.6mm 0.8mm 1.6mm rgba(118, 84, 58, 0.18); rotate: -1.5deg; text-align: center; }
.ivv .bc-quote .qcard::before { content: ""; position: absolute; top: -2.4mm; left: 50%; width: 22mm; height: 5mm; translate: -50% 0; background: rgba(168, 181, 138, 0.78); rotate: 2deg; }
.ivv .bc-quote .qtext { display: block; max-height: 46mm; overflow: hidden; font-family: var(--f-hand); font-weight: 700; font-size: 9mm; line-height: 1.12; color: var(--brown);
  text-wrap: balance; overflow-wrap: anywhere; }
.ivv .bc-quote .qsign { display: block; margin-top: 3mm; color: var(--honey); }
.ivv .bc-quote .qsign svg { width: 22mm; height: 5mm; }
.ivv .back.with-families .bc-min, .ivv .back.with-families .bc-quote { height: 74mm; margin-top: 0; }
.ivv .back.with-families .bc-quote .qcard { scale: 0.8; }
.ivv .back .tm-block { margin-top: 8mm; }
.ivv .front { background: radial-gradient(circle at 50% 38%, #ffffff 0, transparent 70%); }
.ivv .guest-label { position: relative; flex: none; width: 64mm; height: 32mm; margin-top: 5mm; display: flex; align-items: center; justify-content: center;
  background: #ffffff; border: 0.4mm dotted var(--honey); }
.ivv .ann .content { padding: 15mm 17mm 25mm; justify-content: space-between; }
.ivv .ann .dt { display: block; width: 112mm; white-space: nowrap; font-family: var(--f-display); font-weight: 700; color: var(--brown); line-height: 1.15; margin-top: 1.5mm;
  font-variant-numeric: lining-nums tabular-nums; font-feature-settings: "lnum" 1, "tnum" 1; }
.ivv .fam .content { padding: 33mm 15mm 0; justify-content: flex-start; }
.ivv .panel.back .bc-min, .ivv .panel.back.with-families .bc-min { width: 86mm; height: 86mm; margin-top: 0; }
.ivv .panel.back .bc-min .mono-min { width: 64mm; margin-top: 3mm; }
.ivv .bc-ring { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--sage); stroke-width: 0.55; }
.ivv .bc-ring .in { stroke: var(--honey); stroke-width: 0.3; stroke-dasharray: 1 1.4; }
.ivv .bc-ring-sf { position: absolute; top: -7mm; left: 50%; width: 14mm; height: 14mm; padding: 0.8mm; translate: -50% 0; border-radius: 50%; background: #fff; }
.ivv .bc-date { margin-top: 3.5mm; font-family: var(--f-ui); font-weight: 600; font-size: 4.2mm; letter-spacing: 1.4mm; padding-left: 1.4mm; color: var(--olive); font-variant-numeric: lining-nums; }
.ivv .bc-date:empty { display: none; }
.ivv .panel.ann, .ivv .panel.ann * { font-variant-numeric: lining-nums tabular-nums !important; font-feature-settings: "lnum" 1, "tnum" 1 !important; }
.ivv .panel.ann .bismillah { font-size: 7.8mm; }
.ivv .panel.ann .salam { font-size: 5mm; width: 120mm; margin-top: 2.4mm; }
.ivv .panel.ann .msg { font-size: 5mm; width: 114mm; line-height: 1.32; margin-top: 4mm; }
.ivv .panel.ann .couple { gap: 6mm; }
.ivv .panel.ann .pname { font-size: 7.5mm; }
.ivv .panel.ann .parents { font-size: 5.1mm; margin-top: 2mm; }
.ivv .panel.ann .dengan { font-size: 9.6mm; }
.ivv .panel.ann .sched { font-size: 5mm; }
.ivv .panel.ann .times { width: 104mm; margin-top: 6mm; }
.ivv .panel.ann .times .label { font-size: 5mm !important; }
.ivv .panel.ann .times .tm { margin-top: 1.8mm; }
.ivv .panel.ann .content > * { zoom: var(--k, 1); }
.ivv .panel.fam.without-families .postcard { width: 118mm; height: 104mm; min-height: 0; padding: 2.4mm; border: 0;
  background: repeating-linear-gradient(-45deg, var(--peach) 0 3mm, #fff 3mm 6mm, var(--sage) 6mm 9mm, #fff 9mm 12mm);
  box-shadow: 0 0 5mm 0.8mm rgba(168, 181, 138, 0.35), 0 0.8mm 2.5mm rgba(90, 70, 50, 0.08); }
.ivv .panel.fam.without-families .pc-in { height: 100%; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr);
  background: #fff; text-align: left; }
.ivv .panel.fam.without-families .pc-l { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 4mm; align-items: start; justify-items: start;
  padding: 3.5mm 4mm 2.5mm 4.5mm; text-align: left; }
.ivv .panel.fam.without-families .pc-l > :not(.qr-row) { grid-column: 1; }
.ivv .panel.fam.without-families .pc-l .lok { justify-content: flex-start; font-size: 3.8mm; letter-spacing: 0.5mm; }
.ivv .panel.fam.without-families .pc-l .lok svg { width: 4mm; height: 4mm; }
.ivv .panel.fam.without-families .pc-l .venue, .ivv .panel.fam.without-families .pc-l .venue.wrap { margin-top: 1.4mm; white-space: normal; font-size: 4.8mm !important; line-height: 1.12; }
.ivv .panel.fam.without-families .pc-l .addr { margin-top: 1.2mm; font-size: 4mm; line-height: 1.22; }
.ivv .panel.fam.without-families .qr-row { grid-column: 2; grid-row: 1 / span 3; display: flex; flex-direction: column; align-items: center; align-self: center; gap: 1mm; }
.ivv .panel.fam.without-families .qr-row .qr { width: 20mm; height: 20mm; padding: 0.8mm; }
.ivv .panel.fam.without-families .qr-cap { width: 24mm; text-align: center; font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 2.9mm; line-height: 1.15; color: var(--olive); }
.ivv .panel.fam.without-families .mapbox { position: relative; margin: 0; min-height: 0; overflow: hidden; background: #fffdf6; border-top: 0.25mm solid var(--sage); }
.ivv .panel.fam.without-families .mapbox img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; object-fit: cover; }
.ivv .panel.fam.without-families .pc-in.nomap { grid-template-rows: minmax(0, 1fr); }
.ivv .panel.fam.without-families .pc-in.nomap .pc-l { align-content: center; }
.ivv .panel.fam.without-families .closing { margin-top: 6mm; }
.ivv .pc-in { height: 100%; display: grid; grid-template-columns: minmax(0, 1fr) 36mm; background: #fff; text-align: left; }
.ivv .pc-l { padding: 4mm 3mm 4mm 5.5mm; display: flex; flex-direction: column; justify-content: center; min-width: 0; }
.ivv .pc-l .lok { display: flex; align-items: center; gap: 1.4mm; font-size: 4.5mm; letter-spacing: 0.8mm; }
.ivv .pc-l .lok svg { width: 5mm; height: 5mm; flex: none; }
.ivv .pc-l .venue { display: block; margin-top: 1.6mm; font-family: var(--f-serif); font-weight: 700; font-size: 5.8mm; line-height: 1.1; color: var(--brown); white-space: nowrap; }
.ivv .pc-l .addr { margin-top: 1.8mm; font-family: var(--f-serif); font-weight: 600; font-size: 4.6mm; line-height: 1.2; color: var(--ink);
  font-variant-numeric: lining-nums tabular-nums; font-feature-settings: "lnum" 1, "tnum" 1; }
.ivv .qr { width: 31mm; height: 31mm; aspect-ratio: 1; flex: none; padding: 2%; background: #fff; border: 0.3mm solid rgba(118, 84, 58, 0.3); }
.ivv .qr img { display: block; width: 100%; height: 100%; object-fit: contain; }
.ivv .qr-ph { display: flex; align-items: center; justify-content: center; text-align: center; border: 0.3mm dashed rgba(118, 84, 58, 0.4); font: 700 2.5mm/1.4 var(--f-ui);
  letter-spacing: 0.35mm; text-transform: uppercase; color: rgba(118, 84, 58, 0.45); }
.ivv .cl1 { font-family: var(--f-serif); font-style: normal; font-weight: 500; font-size: 4.7mm; line-height: 1.3; color: var(--ink); }
.ivv .tm-block { margin-top: 5mm; width: 112mm; display: flex; flex-direction: column; align-items: center; }
.ivv .tm-head { margin-top: 2.5mm; font-family: var(--f-display); font-style: italic; font-weight: 500; font-size: 5.8mm; line-height: 1.15; color: var(--brown); }
.ivv .tm-list { list-style: none; margin: 2.5mm 0 0; padding: 0; width: 108mm; display: flex; flex-direction: column; align-items: center; gap: 1.4mm; }
.ivv .tm-list li { max-width: 100%; font-family: var(--f-serif); font-weight: 600; font-size: var(--tm-size, 4.8mm); line-height: 1.2; color: var(--ink); }
.ivv .tm-list.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 1.4mm 6mm; justify-items: center; }
.ivv .tm-list.cols li:last-child:nth-child(odd) { grid-column: 1/-1; }
.ivv .fam.without-families .content { padding: 33mm 15mm 15mm; }
.ivv .fam.without-families .postcard { width: 108mm; height: auto; min-height: 76mm; padding: 3mm; }
.ivv .fam.without-families .pc-in { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr; min-height: 70mm; text-align: center; }
.ivv .fam.without-families .pc-l { align-items: center; justify-content: flex-start; padding: 5mm 6mm 2mm; }
.ivv .fam.without-families .pc-l .lok { justify-content: center; }
.ivv .fam.without-families .pc-l .venue, .ivv .fam.without-families .pc-l .addr { align-self: stretch; min-width: 0; }
.ivv .fam.without-families .pc-l .venue { margin-top: 2.4mm; }
.ivv .fam.without-families .pc-l .addr { margin-top: 2.4mm; font-size: 6.2mm; }
.ivv .fam.without-families .qr { width: 36mm; height: 36mm; padding: 2mm; }
.ivv .fam.without-families .closing { margin-top: 7mm; width: 114mm; }
.ivv .fam.without-families .cl1 { font-size: 5mm; line-height: 1.36; }
.ivv .fam.without-families .cl2 { margin-top: 4.5mm; font-size: 4.8mm; }
`;

export const css = partsCss + pieceCss;

const QSIGN =
  '<svg viewBox="0 0 44 10"><path d="M2 6 C8 1 12 9 18 5 S28 1 33 5" fill="none" stroke="currentColor" stroke-width="0.9" stroke-linecap="round"/>' +
  '<path d="M38 2.5c1.2-1.5 3.6-.8 3.2 1.1-.3 1.5-3.2 3.4-3.2 3.4s-2.9-1.9-3.2-3.4c-.4-1.9 2-2.6 3.2-1.1z" fill="#e9a88a"/></svg>';

// Back cover: the initials seal (minimalist) or the quote card, then the families.
function backCover(ctx, v, opt) {
  const fam = families(ctx.project.families, ctx.texts, v);
  let art;
  if (opt.backCover === "quote") {
    art = `<div class="bc-quote">` +
      '<svg class="orn-svg" viewBox="0 0 60 100" style="right: 10mm; top: 8mm; width: 8mm; height: 13mm; rotate: 24deg; color: var(--sage)"><use href="#sprig"/></svg>' +
      '<svg class="orn-svg" viewBox="0 0 60 100" style="left: 12mm; bottom: 8mm; width: 8mm; height: 13mm; rotate: 204deg; color: var(--sage)"><use href="#sprig"/></svg>' +
      `<div class="qcard"><span class="qtext">${escHtml(fill(opt.quote, v))}</span><span class="qsign">${QSIGN}</span></div></div>`;
  } else {
    const mono = escHtml(v.initials).replace(/&amp;/g, '<span class="amp">&amp;</span>');
    art = `<div class="bc-min">` +
      '<svg class="bc-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49.4"/><circle class="in" cx="50" cy="50" r="47"/></svg>' +
      '<svg class="bc-ring-sf" aria-hidden="true"><use href="#sf"/></svg>' +
      (mono ? `<div class="mono-min" data-fit data-max="24" data-min="10">${mono}</div>` : "") +
      (v.dots ? `<p class="bc-date">${escHtml(v.dots)}</p>` : "") + `</div>`;
  }
  return `<div class="panel back${fam ? " with-families" : ""}">` + bouquetHtml("md", "tl") + bouquetHtml("md", "br") +
    `<div class="content">${art}${fam}</div></div>`;
}

// Inside left: the announcement.
function announcement(ctx, v, opt) {
  const { project, texts } = ctx;
  const g = greeting(project, texts, v);
  const line = (cls, text) => (text ? `<p class="${cls}">${escHtml(text)}</p>` : "");
  return `<div class="panel ann">` + bouquetHtml("xs", "bl") + bouquetHtml("xs", "br") + bouquetHtml("xs", "tl") + bouquetHtml("xs", "tr") +
    `<div class="content">` +
    `<div class="grp">${line("bismillah script", g.bismillah)}${line("salam", g.salam)}${line("msg", g.message)}</div>` +
    people(project, texts, v, opt.nicknameStyle) +
    `<div class="grp">${line("sched", g.when)}` +
    (v.dayDate ? `<p class="dt" data-fit data-max="6.5" data-min="4.5">${escHtml(v.dayDate)}</p>` : "") +
    times(project.events, ctx.lang, texts, v, { labelStyle: "font-size: 4.5mm; letter-spacing: 0.5mm", max: "7", min: "3.5" }) +
    `</div></div></div>`;
}

// Inside right: the location card (venue, address, QR, map) and the closing.
function locationPanel(ctx, v) {
  const { project, texts } = ctx;
  const events = project.events || [];
  const venueEvent = events.find((e) => e && e.type === "resepsi") || events[events.length - 1] || {};
  const loc = location(venueEvent, ctx.assetUrl, texts, v, { venueFit: ["5", "5"], qr: true });
  const g = greeting(project, texts, v);
  const line = (cls, text) => (text ? `<p class="${cls}">${escHtml(text)}</p>` : "");
  return `<div class="panel fam without-families">` + bouquetHtml("xs", "bl") + bouquetHtml("xs", "br") + bouquetHtml("xs", "tl") + bouquetHtml("xs", "tr") +
    `<div class="content"><div class="postcard"><div class="pc-in${loc.map ? "" : " nomap"}">` +
    `<div class="pc-l">${loc.text}${loc.qr}</div>${loc.map}</div></div>` +
    `<div class="closing">${line("cl1", fill(texts["invitation.closing"], v))}${line("cl2", g.wassalam)}</div>` +
    `</div></div>`;
}

function render(ctx) {
  const opt = optionsWithDefaults(ctx.options);
  const texts = ctx.texts || {};
  const project = ctx.project || {};
  const v = textVars(project, ctx.lang);
  const c = { ...ctx, project, texts };
  const warnings = [];
  if (!v.dayDate) warnings.push("No event date yet: the invitation prints without a date");
  const t = {};
  for (const k of ["weddingOf", "amp", "kepada", "addressee", "apology"]) t[k] = fill(texts["invitation." + k], v);

  const paper = PAPERS[0];
  const sheet = (panels) =>
    `<div class="inv ivv" style="width:${paper.w}mm; height:${paper.h}mm">` +
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${SYMBOLS}${PIN_SYMBOL}${SPRIG_SYMBOL}</svg>` +
    `<div class="sheet">${panels.join("")}</div></div>`;
  const back = backCover(c, v, opt);
  const front = frontCover(t, v, opt.guestLabelNumber);
  const pages = [
    { w: paper.w, h: paper.h, html: sheet(opt.swapOutside ? [front, back] : [back, front]), label: "Outside (back and front cover)" },
    { w: paper.w, h: paper.h, html: sheet([announcement(c, v, opt), locationPanel(c, v)]), label: "Inside (print flipping on the short edge)", duplex: "short" },
  ];
  return { pages, warnings };
}

// The page's fitText() (names keep their size and wrap; the times share one size; the quote
// shrinks to its card), placeNotes() and fitFamilies(), in that order; then fitAnnouncement(), an
// addition that only acts when the announcement would run off its panel (very long names), and
// first fitCoverNames(), which only acts when the cover's names would not fit.
export function fit(root) {
  fitCoverNames(root);
  fitText(root, { skip: ".bname" });
  fitQuote(root);
  placeNotes(root);
  fitFamiliesFolded(root);
  fitAnnouncement(root);
}

export default {
  id: "invitation-folded",
  kind: "extra",
  name: "Invitation, folded",
  supports: { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] },
  papers: PAPERS,
  bleed: false,
  noBleed: "folded from one sheet, not cut",
  stocks: ["ivory"],
  options: OPTIONS,
  textKeys: TEXT_KEYS,
  css,
  render,
  fit,
};
