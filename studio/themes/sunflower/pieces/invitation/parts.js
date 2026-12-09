// Pure ES module: usable from Node and the browser.
// Markup builders and css shared by the invitation pieces (invitation-flat: aa-undangan-bigger.html,
// and the folded invitation: invitation-v1.html). They return HTML strings in the source pages' own
// DOM shape, so the pages' css (copied verbatim) styles them. Every project or text string is
// filled with fill() and escaped here; callers pass raw texts (resolved theme texts) and vars
// (textVars of the project).
import { fill, escHtml } from "../../../../shared/text.js";
import { bouquetHtml } from "../../flora.js";

const clean = (s) => String(s == null ? "" : s).trim();

// The css both invitation pages share rule for rule (sections 1, 3, 4, 5 of the pages), scoped
// under .inv: the piece's page root carries class "inv" plus its own class, and the piece adds
// the rules that differ (sheet, front/back covers, postcard columns).
export const css = `
.inv { --sun: #f6c945; --butter: #fbe8a6; --cream: #fff8e7; --vanilla: #fff1cc; --honey: #d9a441; --sage: #a8b58a;
  --olive: #68794d; --brown: #76543a; --peach: #f5c6a5; --ink: #5e4230; --paper: #fffdf5;
  --f-serif: "Cormorant Garamond", Georgia, serif; --f-display: "Playfair Display", Georgia, serif;
  --f-hand: "Caveat", "Segoe Script", cursive; --f-script: "Dancing Script", "Brush Script MT", cursive;
  --f-ui: "DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--ink); font-family: var(--f-ui); line-height: 1.5; font-style: normal; font-weight: 400; text-align: left;
  letter-spacing: normal; -webkit-font-smoothing: antialiased; }
.inv, .inv *, .inv *::before, .inv *::after { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.inv [hidden] { display: none !important; }
.inv h1, .inv h2, .inv p { margin: 0; }
.inv .panel { position: relative; width: 148.5mm; height: 210mm; overflow: hidden; }
.inv .panel::before { content: ""; position: absolute; inset: 8mm; border: 0.35mm solid var(--sage); border-radius: 3mm; z-index: 0; }
.inv .panel::after { content: ""; position: absolute; inset: 10.4mm; border: 0.2mm dashed rgba(217, 164, 65, 0.8); border-radius: 2mm; z-index: 0; }
.inv .content { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; align-items: center; text-align: center; }
.inv .bq { position: absolute; width: 60mm; aspect-ratio: 1; z-index: 1; pointer-events: none; }
.inv .bq.sm { width: 38mm; }
.inv .bq.xs { width: 30mm; }
.inv .bq.md { width: 48mm; }
.inv .bq.tl { top: 3.5mm; left: 3.5mm; }
.inv .bq.tr { top: 3.5mm; right: 3.5mm; scale: -1 1; }
.inv .bq.bl { bottom: 3.5mm; left: 3.5mm; scale: 1 -1; }
.inv .bq.br { bottom: 3.5mm; right: 3.5mm; scale: -1 -1; }
.inv .bq > * { position: absolute; display: block; }
.inv .bq .sf { aspect-ratio: 1; }
.inv .bq .sf.big { width: 62%; left: 0; top: 0; }
.inv .bq .sf.mid { width: 38%; left: 48%; top: 30%; }
.inv .bq .sf.small { width: 26%; left: 12%; top: 58%; }
.inv .bq .dz { width: 15%; aspect-ratio: 1; }
.inv .bq .dz.d1 { left: 62%; top: 6%; }
.inv .bq .dz.d2 { left: 36%; top: 70%; }
.inv .bq .lf { width: 34%; aspect-ratio: 40/28; }
.inv .bq .lf.a { left: 46%; top: 2%; rotate: 25deg; }
.inv .bq .lf.b { left: 2%; top: 50%; rotate: 75deg; }
.inv .bq .lf.c { left: 42%; top: 52%; rotate: -20deg; }
.inv .deco { position: absolute; z-index: 1; pointer-events: none; aspect-ratio: 1; }
.inv .deco.bfly { aspect-ratio: 3/2; }
.inv .bfly { color: var(--peach); }
.inv .label { font-family: var(--f-ui); font-weight: 700; font-size: 4.5mm; letter-spacing: 0.9mm; text-transform: uppercase; color: var(--olive); }
.inv .script { font-family: var(--f-script); font-weight: 700; }
.inv .orn { display: flex; align-items: center; justify-content: center; gap: 2.5mm; width: 58mm; color: var(--honey); }
.inv .orn::before, .inv .orn::after { content: ""; flex: 1; height: 0.3mm;
  background: repeating-linear-gradient(90deg, var(--honey) 0 1.3mm, transparent 1.3mm 2.5mm); }
.inv .orn svg { width: 7mm; height: 7mm; flex: none; }
.inv .front .content { justify-content: flex-start; padding: 19mm 16mm 0; }
.inv .wedof { margin-top: 18mm; font-size: 4.9mm; }
.inv .cname { width: 100mm; margin-top: 2mm; font-family: var(--f-display); font-weight: 500; font-size: 18.5mm; line-height: 1.14; color: var(--brown); text-wrap: balance; }
.inv .camp { font-family: var(--f-script); font-weight: 700; font-size: 11mm; line-height: 1; color: var(--honey); margin-top: 1mm; }
.inv .cdate { margin-top: 3.5mm; font-family: var(--f-display); font-weight: 700; font-size: 4.5mm; letter-spacing: 0.5mm; text-transform: uppercase;
  color: var(--olive); width: 112mm; font-variant-numeric: lining-nums tabular-nums; font-feature-settings: "lnum" 1, "tnum" 1; }
.inv .kepada { margin-top: 6.5mm; font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 5.8mm; line-height: 1.1; color: var(--olive); }
.inv .addressee { margin-top: 1.5mm; font-family: var(--f-display); font-weight: 500; font-size: 6.2mm; line-height: 1.2; color: var(--brown); }
.inv .guest-label::before { content: ""; position: absolute; inset: 1.3mm; border: 0.2mm solid rgba(168, 181, 138, 0.85); pointer-events: none; }
.inv .gl-no { font-family: var(--f-display); font-weight: 700; font-size: 12mm; line-height: 1; color: var(--brown); }
.inv .apology { margin-top: 4.5mm; width: 90mm; font-family: var(--f-serif); font-style: italic; font-weight: 500; font-size: 4.5mm; line-height: 1.3; color: var(--ink); }
.inv .grp { display: flex; flex-direction: column; align-items: center; }
.inv .couple { display: flex; flex-direction: column; align-items: center; gap: 3mm; }
.inv .bismillah { font-size: 7mm; line-height: 1.1; color: var(--olive); }
.inv .salam { margin-top: 2mm; width: 116mm; font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.5mm; line-height: 1.2; color: var(--ink); }
.inv .msg { margin-top: 3.5mm; width: 104mm; font-family: var(--f-serif); font-weight: 500; font-size: 4.5mm; line-height: 1.28; color: var(--ink); }
.inv .person { display: flex; flex-direction: column; align-items: center; }
.inv .pname { width: 114mm; font-family: var(--f-display); font-weight: 500; font-size: 8.6mm; line-height: 1.14; letter-spacing: 0.25mm;
  text-transform: uppercase; color: var(--brown); text-wrap: balance; }
.inv .parents { margin-top: 1.4mm; width: 112mm; font-family: var(--f-serif); font-weight: 500; font-size: 4.6mm; line-height: 1.25; color: var(--ink); text-wrap: balance; }
.inv .parents .nb { display: inline-block; max-width: 100%; }
.inv .postit { position: absolute; top: 0; left: 50%; translate: -50% 0; z-index: 10; white-space: nowrap; padding: 1.3mm 3.2mm 1.1mm; background: #fbe0cb;
  border: 0.2mm solid rgba(118, 84, 58, 0.28); box-shadow: 0.4mm 0.6mm 1.2mm rgba(118, 84, 58, 0.16); font-family: var(--f-hand); font-weight: 700;
  font-size: 4.5mm; line-height: 1.05; color: var(--brown); text-align: center; rotate: -3deg; }
.inv .postit::before { content: ""; position: absolute; top: -1.7mm; left: 50%; width: 9mm; height: 3mm; translate: -50% 0; background: rgba(168, 181, 138, 0.78); rotate: -3deg; }
.inv .postit.pos-below { position: static; translate: none; display: block; width: max-content; margin: 1mm auto 0; padding: 0; background: none; border: 0;
  box-shadow: none; font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.5mm; color: var(--olive); rotate: 0deg; }
.inv .postit.pos-below::before { display: none; }
.inv .postit.pos-hand { top: 0.5mm; padding: 0; background: none; border: 0; box-shadow: none; font-size: 6mm; line-height: 1; color: var(--brown); rotate: -4deg; }
.inv .postit.pos-hand::before { display: none; }
.inv .postit.pos-hand::after { content: ""; position: absolute; left: 50%; top: 100%; width: 6mm; height: 6.5mm; margin-top: 0.4mm; translate: -50% 0; rotate: 4deg;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 30 28' fill='none' stroke='%2376543A' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M15 2V24'/%3E%3Cpath d='M9 18L15 24L21 18'/%3E%3C/svg%3E") no-repeat center / contain; }
.inv .nm-wrap { position: relative; display: block; width: 114mm; padding-top: 7.5mm; }
.inv .nm-wrap.no-note { padding-top: 0; }
.inv .nm-wrap.hand-note { padding-top: 12mm; }
.inv .bname { display: block; white-space: normal; text-wrap: balance; }
.inv .bname .etitle { font: inherit; color: inherit; letter-spacing: inherit; margin-left: 0.25em; }
.inv .dengan { font-size: 8mm; line-height: 1; color: var(--honey); }
.inv .sched { font-family: var(--f-serif); font-style: italic; font-weight: 600; font-size: 4.5mm; line-height: 1.2; color: var(--ink); }
.inv .ann .dt::after { content: ""; display: block; width: 64mm; height: 1mm; margin: 1.4mm auto 0; border-radius: 1mm; background: var(--peach); }
.inv .times { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); width: 100mm; margin-top: 5mm; }
.inv .times.one { grid-template-columns: minmax(0, 1fr); }
.inv .times > div { padding: 0 3mm; min-width: 0; }
.inv .times > div + div { border-left: 0.3mm solid var(--sage); }
.inv .times .tm { display: block; margin-top: 1.2mm; font-family: var(--f-serif); font-weight: 700; font-size: 6.4mm; line-height: 1.1; color: var(--brown);
  white-space: nowrap; font-variant-numeric: lining-nums tabular-nums; font-feature-settings: "lnum" 1, "tnum" 1; }
.inv .closing { margin-top: 6mm; width: 110mm; }
.inv .cl2 { margin-top: 3mm; font-family: var(--f-serif); font-weight: 700; font-size: 4.5mm; line-height: 1.25; color: var(--olive); }
.inv .postcard { position: relative; flex: none; width: 112mm; height: 50mm; padding: 2.4mm;
  background: repeating-linear-gradient(-45deg, var(--peach) 0 3mm, #fff 3mm 6mm, var(--sage) 6mm 9mm, #fff 9mm 12mm); }
.inv .pc-l .venue.wrap { white-space: normal; }
`;

// The pin the location label uses (the page's #pin symbol); flora's SYMBOLS has the flowers.
export const PIN_SYMBOL =
  '<defs><symbol id="pin" viewBox="0 0 24 24"><path d="M12 2C7.6 2 4 5.5 4 9.9 4 15.8 12 22 12 22s8-6.2 8-12.1C20 5.5 16.4 2 12 2z" fill="#E9A88A" stroke="#76543A" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="10" r="3.3" fill="#FFF8E7" stroke="#76543A" stroke-width="1"/></symbol></defs>';

export const NICKNAME_STYLES = ["sticky", "hand", "below", "inline", "hidden"];
// The nicknameStyle option both pieces offer, with labelled choices.
const NICKNAME_LABELS = { sticky: "Sticky note", hand: "Handwritten with an arrow", below: "Below the name", inline: "In brackets after the name", hidden: "Not shown" };
export const NICKNAME_OPTION = {
  key: "nicknameStyle", label: "Nickname style", type: "choice", default: "sticky",
  choices: NICKNAME_STYLES.map((value) => ({ value, label: NICKNAME_LABELS[value] })),
};

// The front cover's decorations (the same on both pages).
const FRONT_DECOS =
  '<svg class="deco bfly" style="left: 114mm; top: 60mm; width: 9mm; rotate: 14deg"><use href="#bfly"/></svg>' +
  '<svg class="deco bfly" style="left: 15mm; top: 128mm; width: 8mm; rotate: -14deg; color: var(--sage)"><use href="#bfly"/></svg>' +
  '<svg class="deco" style="left: 20mm; top: 100mm; width: 4mm; color: var(--honey)"><use href="#star"/></svg>' +
  '<svg class="deco" style="left: 124mm; top: 132mm; width: 4mm; color: #e9a88a"><use href="#heart"/></svg>' +
  '<svg class="deco" style="left: 122mm; top: 106mm; width: 3.4mm; color: var(--honey)"><use href="#star"/></svg>';

// The front cover (guest label) panel, the same markup on both pages. t: filled texts weddingOf,
// amp, kepada, addressee, apology; v: textVars; guestLabelNumber printed in the label when given.
export function frontCover(t, v, guestLabelNumber) {
  const p = (cls, text, style) => (text ? `<p class="${cls}"${style ? ` style="${style}"` : ""}>${escHtml(text)}</p>` : "");
  return `<div class="panel front">` +
    bouquetHtml("md", "tl") + bouquetHtml("sm", "br") + bouquetHtml("sm", "tr") + bouquetHtml("sm", "bl") + FRONT_DECOS +
    `<div class="content">` +
    p("label wedof", t.weddingOf) + p("cname", v.BRIDE) + p("camp", t.amp) + p("cname", v.GROOM, "margin-top: 0") + p("cdate", v.dayDate) +
    p("kepada", t.kepada) + p("addressee", t.addressee) +
    `<div class="guest-label">${guestLabelNumber ? `<span class="gl-no">${escHtml(guestLabelNumber)}</span>` : ""}</div>` +
    p("apology", t.apology) +
    `</div></div>`;
}

// "07.00" -> "07:00 AM", "13.30" -> "01:30 PM" (the source's time format); anything else as typed.
export function clock(t) {
  const m = /^(\d{1,2})[.:](\d{2})$/.exec(clean(t));
  if (!m) return clean(t);
  const h = Number(m[1]);
  if (h > 23) return clean(t);
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, "0")}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

// One person's name block: .nm-wrap with the nickname note (renderPeople() of the pages) and the
// parents line. style: sticky | hand | below | inline | hidden. Returns the .grp.person html.
export function person(p, role, texts, vars, style = "sticky") {
  p = p || {};
  const pos = NICKNAME_STYLES.includes(style) ? style : "sticky";
  const nick = clean(p.nickname);
  let name = clean(p.full) || clean(p.short);
  if (nick && pos === "inline") name += " (" + nick + ")";
  const title = clean(p.title);
  const bname = `<span class="bname"><span class="nmtxt">${escHtml(name)}</span>${title ? `,<span class="etitle">${escHtml(title)}</span>` : ""}</span>`;
  const shown = !!nick && pos !== "hidden" && pos !== "inline";
  const hasNote = !!nick && (pos === "sticky" || pos === "hand");
  let note = "";
  if (shown) {
    const cls = "postit" + (pos === "below" ? " pos-below" : pos === "hand" ? " pos-hand" : "");
    const pre = clean(p.nicknamePrefix);
    const text = pos === "below" ? (pre ? pre + " " : "") + "“" + nick + "”" : nick;
    note = `<span class="${cls}">${escHtml(text)}</span>`;
  }
  const wrapCls = "nm-wrap" + (hasNote ? (pos === "hand" ? " hand-note" : "") : " no-note");
  const inner = pos === "below" ? bname + note : note + bname;
  const par = parentsLine(p, texts, vars);
  return `<div class="grp person"><p class="pname"><span class="${wrapCls}" data-person="${role}">${inner}</span></p>` +
    (par ? `<p class="parents">${par}</p>` : "") + `</div>`;
}

// "{relation} dari <nb>Bapak F</nb> <nb>& Ibu M</nb>"; "" when there are no parents.
// texts["invitation.parents"] = [relation line, father, mother, joining word].
export function parentsLine(p, texts, vars) {
  const [relT, fatherT, motherT, and] = (texts && texts["invitation.parents"]) || ["{relation}", "{name}", "{name}", "&"];
  const father = clean(p.father);
  const mother = clean(p.mother);
  if (!father && !mother) return "";
  const relation = clean(p.relation).replace(/\s+(dari|of)$/i, "");
  const parts = [];
  if (relation) parts.push(escHtml(clean(fill(relT, { ...vars, relation }))));
  if (father) parts.push(`<span class="nb">${escHtml(clean(fill(fatherT, { ...vars, name: father })))}</span>`);
  if (mother) parts.push(`<span class="nb">${escHtml((father ? clean(and) + " " : "") + clean(fill(motherT, { ...vars, name: mother })))}</span>`);
  return parts.join(" ");
}

// The couple block: bride, "dengan", groom.
export function people(project, texts, vars, style) {
  const c = (project && project.couple) || {};
  return `<div class="couple">${person(c.bride, "bride", texts, vars, style)}` +
    `<div class="grp"><p class="dengan script">${escHtml(fill(texts["invitation.dengan"], vars))}</p></div>` +
    `${person(c.groom, "groom", texts, vars, style)}</div>`;
}

// "Turut mengundang" block: the heading and one line per family; "" when the list is empty.
export function families(list, texts, vars) {
  const names = (list || []).map(clean).filter(Boolean);
  if (!names.length) return "";
  return `<div class="tm-block"><span class="tm-head">${escHtml(fill(texts["invitation.families"], vars))}</span>` +
    `<ul class="tm-list">${names.map((n) => `<li>${escHtml(n)}</li>`).join("")}</ul></div>`;
}

// The times block: one column per event (akad, resepsi), labels from invitation.akad / .resepsi.
// Times: invitation.timeRange when the event has an end, invitation.timeOpen for the last event
// ("{start} - Selesai"), else invitation.time. lang is unused (the texts carry the language).
// opts: the label's inline style and the times' fit range (the flat card's by default; the folded
// page uses 4.5 mm / 0.5 mm labels and 7..3.5 mm times).
export function times(events, lang, texts, vars = {}, { labelStyle = "font-size: 3.2mm; letter-spacing: 0.4mm", max = "4.6", min = "3.4" } = {}) {
  const list = (events || []).filter((e) => e && (e.type === "akad" || e.type === "resepsi"));
  if (!list.length) return "";
  const cols = list.map((e, i) => {
    const label = fill(texts[e.type === "akad" ? "invitation.akad" : "invitation.resepsi"], vars);
    const start = clock(e.start);
    const end = clock(e.end);
    const tpl = end ? texts["invitation.timeRange"] : i === list.length - 1 ? texts["invitation.timeOpen"] : texts["invitation.time"];
    const time = start ? fill(tpl, { ...vars, start, end }) : "";
    return `<div><span class="label" style="${labelStyle}">${escHtml(label)}</span>` +
      (time ? `<span class="tm" data-fit data-max="${max}" data-min="${min}">${escHtml(time)}</span>` : "") + `</div>`;
  });
  return `<div class="times${cols.length === 1 ? " one" : ""}">${cols.join("")}</div>`;
}

// The location text column: the "Lokasi" label, venue (fitted) and address. withFamilies picks the
// venue's fit range as the flat card does (3.8..3.2 mm beside the families, 4.4..3.6 mm alone);
// venueFit ([max, min]) overrides it (the folded page fixes it at 5..5).
export function locationText(event, texts, vars, { withFamilies = true, venueFit } = {}) {
  const e = event || {};
  const venue = clean(e.venue);
  const addr = clean(e.address);
  const [max, min] = venueFit || (withFamilies ? ["3.8", "3.2"] : ["4.4", "3.6"]);
  return `<p class="label lok"><svg aria-hidden="true"><use href="#pin"/></svg>${escHtml(fill(texts["invitation.location"], vars))}</p>` +
    (venue ? `<span class="venue" data-fit data-max="${max}" data-min="${min}">${escHtml(venue)}</span>` : "") +
    (addr ? `<p class="addr">${escHtml(addr)}</p>` : "");
}

// The map box: the event's map image (event.map, a photo file) filling the box as the page's
// slice-cropped SVG did; "" when there is no map.
export function mapBox(event, assetUrl) {
  const file = clean(event && event.map);
  if (!file) return "";
  const src = typeof assetUrl === "function" ? assetUrl(file) : file;
  return `<div class="mapbox"><img src="${escHtml(src)}" alt=""></div>`;
}

// The QR row (the folded page's renderQR()): the event's own QR image (event.qr, a photo file),
// never a generated one, and the caption; the page's placeholder box when there is no QR.
// texts["invitation.qrPlaceholder"] holds the placeholder's lines.
export function qrRow(event, assetUrl, texts, vars) {
  const file = clean(event && event.qr);
  let box;
  if (file) {
    const src = typeof assetUrl === "function" ? assetUrl(file) : file;
    box = `<img src="${escHtml(src)}" alt="Location QR code">`;
  } else {
    const ph = texts["invitation.qrPlaceholder"];
    const lines = (Array.isArray(ph) ? ph : [ph]).map((l) => escHtml(fill(l, vars)));
    box = `<div class="qr-ph" style="width:100%;height:100%">${lines.join("<br>")}</div>`;
  }
  const cap = clean(fill(texts["invitation.qrCaption"], vars));
  return `<div class="qr-row"><div class="qr">${box}</div>${cap ? `<span class="qr-cap">${escHtml(cap)}</span>` : ""}</div>`;
}

// Location card content: { text, map, qr } for the event (the location column, the map box and,
// with opts.qr, the QR row; "" without it).
export function location(event, assetUrl, texts, vars, opts = {}) {
  return {
    text: locationText(event, texts, vars, opts),
    map: mapBox(event, assetUrl),
    qr: opts.qr ? qrRow(event, assetUrl, texts, vars) : "",
  };
}

// The religious and opening lines. bismillah only with religious.bismillah; the salam, the
// "Allah SWT" message, "InsyaAllah" and the wassalam only with religious.islamic, else the neutral
// lines (invitation.openingPlain, .messagePlain, .whenPlain) and no wassalam.
export function greeting(project, texts, vars) {
  const r = (project && project.religious) || {};
  const t = (k) => fill(texts[k], vars);
  return {
    bismillah: r.bismillah ? t("invitation.bismillah") : "",
    salam: r.islamic ? t("invitation.salam") : t("invitation.openingPlain"),
    message: r.islamic ? t("invitation.message") : t("invitation.messagePlain"),
    when: r.islamic ? t("invitation.when") : t("invitation.whenPlain"),
    wassalam: r.islamic ? t("invitation.wassalam") : "",
  };
}
