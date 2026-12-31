// Pure ES module: usable from Node and the browser.
// Core guest book: A4 landscape pages, single sided, to bind as a book. A front cover, the inside
// pages (10 by default) in one of three styles, then a back cover:
//   lined    two ruled columns, like a notebook: guests write one after another
//   prompts  six cards a page: from, address, wishes, and a "who is more ...?" question to tick
//   signin   two numbered tables a page (no, name, address, signature), numbers running on
// Every inside page carries the couple's names and date at the top and a thank-you line below.
import { makeFace } from "../layout.js";
import { stockOption, stockOf, readCouple, report, warningsOf, intOption, shuffle, seedOf, ALL_EVENTS, LANGS } from "../common.js";
import { sheetSvg } from "../layout.js";
import { rule, labelRow, tickRow, planTicks } from "./writing.js";

const W = 297;
const H = 210;
const PAPERS = [{ id: "a4-landscape", w: W, h: H }];
export const STYLES = ["lined", "prompts", "signin"];
const TEXT_KEYS = [
  "core.guestBook", "core.guestBookTagline", "core.guestBookSignin", "core.guestBookHint", "core.guestBookHeads", "core.guestBookFooter",
  "core.wishRows", "core.questions", "core.who", "core.thanks", "core.withLove", "core.amp",
];
export const SIGNIN_ROWS = 15;
const r2 = (n) => Math.round(n * 100) / 100;

// A cover's block centred inside the frame. The safe area of an arched card starts below the
// arch's shoulders, which on a wide page leaves the upper third empty; the arch's own width
// (face.widthAt) still keeps the lines clear of it.
export const inFrame = (face) => ({ top: face.m + face.p, bottom: face.h - face.m - face.p });

export default function guestBook(env) {
  const { tokens, art } = env;
  const options = [
    stockOption(tokens),
    { key: "style", label: "Inside pages", type: "choice", default: "lined",
      choices: [{ value: "lined", label: "Lined" }, { value: "prompts", label: "Prompts" }, { value: "signin", label: "Sign-in" }] },
    { key: "pages", label: "How many inside pages", type: "number", default: 10, min: 1, max: 60 },
  ];

  const faceOf = (ctx, corners) => makeFace(env, { w: W, h: H, stock: stockOf(tokens, ctx.options), corners, warnings: [] });

  function cover(ctx, c, style) {
    const R = c.R;
    const face = faceOf(ctx, { tl: 54, tr: 38, bl: 38, br: 54 });
    face.add(face.background());
    face.stack([
      { t: "text", text: R.t("core.guestBook"), style: "title", size: 22 },
      { t: "space", h: 2 },
      { t: "text", text: R.t(style === "signin" ? "core.guestBookSignin" : "core.guestBookTagline"), style: "body", size: 5.4, maxLines: 2, w: 170 },
      { t: "space", h: 6 },
      { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 30, face.paint) },
      { t: "space", h: 7 },
      { t: "couple", bride: c.bride, groom: c.groom, size: 14, ampSize: 13, w: 180 },
      { t: "space", h: 3 },
      { t: "text", text: c.date, style: "kicker", size: 3.8 },
    ], inFrame(face));
    face.accents([{ x: 236, y: 92, size: 7 }, { x: 58, y: 126, size: 5.4 }, { x: 250, y: 132, size: 4.6 }]);
    return face;
  }

  function backCover(ctx, c) {
    const R = c.R;
    const face = faceOf(ctx, { tl: 44, tr: 30, bl: 30, br: 44 });
    face.add(face.background());
    face.stack([
      { t: "draw", h: 34, draw: (cx, top) => art.monogram(cx, top + 17, 34, c.initials, face.paint) },
      { t: "space", h: 3 },
      { t: "text", text: c.dots, style: "label", size: 3.2 },
      { t: "space", h: 9 },
      { t: "text", text: R.t("core.guestBookFooter"), style: "body", size: 5.6, maxLines: 2, w: 170 },
      { t: "space", h: 5 },
      { t: "draw", h: 6, draw: (cx, top) => art.divider(cx, top + 3, 30, face.paint) },
      { t: "space", h: 5 },
      { t: "text", text: R.t("core.withLove"), style: "script", size: 6.4, over: { color: "script" } },
      { t: "space", h: 1 },
      { t: "couple", bride: c.bride, groom: c.groom, size: 6.4, ampSize: 7, w: 150 },
    ], inFrame(face));
    return face;
  }

  // An inside page's frame, its header (names and date) and footer; returns the writing area.
  function insideFace(ctx, c) {
    const face = faceOf(ctx, { tl: 20, tr: 20, bl: 20, br: 20 });
    face.add(face.background());
    const s = face.safe;
    const head = face.stack([
      { t: "couple", bride: c.bride, groom: c.groom, size: 6, ampSize: 6.6, w: 150 },
      { t: "space", h: 0.6 },
      { t: "text", text: c.date, style: "label", size: 2.8 },
    ], { top: s.y - 1, bottom: s.y + 17, align: "top", id: "head" });
    const ry = r2(head.bottom + 2.2);
    face.add(`<path d="M${r2(W / 2 - 70)} ${ry}H${r2(W / 2 - 22)}M${r2(W / 2 + 22)} ${ry}H${r2(W / 2 + 70)}" stroke="${face.tone.accent}" stroke-width=".3" stroke-linecap="round" fill="none"/>`);
    const foot = face.stack([{ t: "text", text: c.R.t("core.guestBookFooter"), style: "small", size: 3.8, w: 170 }], { top: s.y + s.h - 6, bottom: s.y + s.h + 1, id: "foot" });
    const area = { x: s.x + 4, y: ry + 5, w: s.w - 8, h: foot.top - 4 - (ry + 5) };
    return { face, area };
  }

  /* ---------- inside styles ---------- */
  // Two ruled columns with a hint at the top of each.
  function lined(face, area, R) {
    const gap = 16;
    const cw = (area.w - gap) / 2;
    const tone = face.tone;
    let s = `<path d="M${r2(area.x + area.w / 2)} ${r2(area.y + 2)}V${r2(area.y + area.h - 2)}" stroke="${tone.accent}" stroke-width=".25" stroke-dasharray="1 .8" fill="none"/>`;
    for (let k = 0; k < 2; k++) {
      const x = area.x + k * (cw + gap);
      s += face.fitLine(`hint${k}`, R.t("core.guestBookHint"), x + cw / 2, area.y, cw, "small", { size: 3.9 }).svg;
      for (let y = area.y + 12.5; y <= area.y + area.h - 0.5; y += 8.5) s += rule(x, x + cw, y, tone);
    }
    return s;
  }

  // Six cards: from, address, wishes and as many lines as fit, then a question with tick boxes.
  function prompts(face, area, R, page, questions, whoList) {
    const cols = 3;
    const rows = 2;
    const gap = 6;
    const cw = (area.w - gap * (cols - 1)) / cols;
    const ch = (area.h - gap * (rows - 1)) / rows;
    const tone = face.tone;
    const [from, address, wishes] = R.list("core.wishRows");
    const ticks = planTicks(face, whoList, cw - 9.6);
    let s = "";
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const n = j * cols + i;
        const x = area.x + i * (cw + gap);
        const y = area.y + j * (ch + gap);
        const id = `card${n}`;
        s += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(cw)}" height="${r2(ch)}" rx="2.2" fill="none" stroke="${tone.accent}" stroke-width=".22" stroke-dasharray=".9 .7"/>`;
        s += `<circle cx="${r2(x + cw - 7)}" cy="${r2(y)}" r="3.6" fill="${tone.paper}"/>` + art.motif(x + cw - 7, y, 6, face.paint);
        const px = x + 4.5;
        const pw = cw - 9;
        const q = questions.length ? questions[(page * cols * rows + n) % questions.length] : "";
        // long names on the tick row take more lines: their room comes off the writing rows
        const qh = q ? 12.5 + ticks.extra : 0;
        const room = ch - 6 - qh;
        const count = Math.max(4, Math.floor(room / 7.2));
        const rh = room / count;
        const lines = [[from], [address], [wishes, true], ...Array(count - 3).fill([""])];
        let yy = y + 3;
        lines.forEach(([label, msg], k) => {
          s += labelRow(face, `${id}.r${k}`, label ? `${label}:` : "", px, pw, yy, rh, { msg, size: msg ? 4.6 : 3.7 });
          yy += rh;
        });
        if (q) {
          s += face.fitLine(`${id}.q`, q, px, yy + 0.8, pw, "small", { size: 3.6, anchor: "start", lh: 5 }).svg;
          s += tickRow(face, `${id}.who`, whoList, px + 0.6, pw - 0.6, yy + 5.4 + ticks.extra, 6.4);
        }
      }
    }
    return s;
  }

  // Two tables of SIGNIN_ROWS rows; the numbers run on from page to page.
  function signin(face, area, R, page) {
    const gap = 12;
    const tw = (area.w - gap) / 2;
    const tone = face.tone;
    const heads = R.list("core.guestBookHeads");
    const share = [0.09, 0.34, 0.31, 0.26];
    const headH = 7;
    const rh = (area.h - headH) / SIGNIN_ROWS;
    let s = "";
    for (let k = 0; k < 2; k++) {
      const x0 = area.x + k * (tw + gap);
      const xs = [x0];
      share.forEach((f) => xs.push(xs[xs.length - 1] + tw * f));
      s += `<rect x="${r2(x0)}" y="${r2(area.y)}" width="${r2(tw)}" height="${r2(headH)}" fill="${tone.accent2}" fill-opacity=".22"/>`;
      heads.slice(0, 4).forEach((hd, i) => {
        s += face.fitLine(`t${k}.h${i}`, hd, (xs[i] + xs[i + 1]) / 2, area.y + 0.6, xs[i + 1] - xs[i] - 2, "label", { size: 2.7, lh: headH - 1.2 }).svg;
      });
      for (let r = 0; r <= SIGNIN_ROWS; r++) {
        const y = area.y + headH + r * rh;
        s += `<path d="M${r2(x0)} ${r2(y)}H${r2(x0 + tw)}" stroke="${tone.line}" stroke-width="${r === 0 || r === SIGNIN_ROWS ? ".35" : ".22"}" fill="none"/>`;
        if (r < SIGNIN_ROWS) {
          const n = page * 2 * SIGNIN_ROWS + k * SIGNIN_ROWS + r + 1;
          s += face.fitLine(`t${k}.n${r}`, String(n), (xs[0] + xs[1]) / 2, y + (rh - 4.4) / 2, xs[1] - xs[0] - 1.5, "small", { size: 3.3, lh: 4.4, over: { italic: false, nums: "lining-nums tabular-nums", color: "muted" } }).svg;
        }
      }
      for (const x of xs.slice(1, -1)) s += `<path d="M${r2(x)} ${r2(area.y)}V${r2(area.y + headH + SIGNIN_ROWS * rh)}" stroke="${tone.line}" stroke-width=".22" fill="none"/>`;
    }
    return s;
  }

  function render(ctx) {
    const c = readCouple(ctx);
    const R = c.R;
    const opts = ctx.options || {};
    const style = STYLES.includes(opts.style) ? opts.style : "lined";
    const count = intOption(opts.pages, 1, 60, 10);
    const warnings = [];
    if (!c.iso) warnings.push("No event date yet: the guest book prints without a date");
    const cx = { ...ctx, options: opts };
    const front = cover(cx, c, style);
    const backF = backCover(cx, c);
    const questions = shuffle(R.list("core.questions").filter(Boolean), seedOf(c.iso));
    const whoList = R.list("core.who").filter(Boolean).slice(0, 3);
    const defs = art.defs(front.paint);
    const one = (face) => sheetSvg(W, H, defs, [{ i: 0, x: 0, y: 0, w: W, h: H, svg: face.svg() }], "");
    const pages = [{ w: W, h: H, svg: one(front), label: "Front cover", bleedColor: front.tone.paper }];
    let first = null;
    const insides = [];
    for (let p = 0; p < count; p++) {
      const { face, area } = insideFace(cx, c);
      face.add(style === "signin" ? signin(face, area, R, p) : style === "prompts" ? prompts(face, area, R, p, questions, whoList) : lined(face, area, R));
      if (!first) first = face;
      insides.push(face);
      pages.push({ w: W, h: H, svg: one(face), label: `Inside page ${p + 1} of ${count}`, bleedColor: face.tone.paper });
    }
    pages.push({ w: W, h: H, svg: one(backF), label: "Back cover", bleedColor: backF.tone.paper });
    const lay = report({ w: W, h: H }, 1, { cover: front, inside: first, back: backF });
    lay.style = style;
    lay.guests = count * (style === "signin" ? 2 * SIGNIN_ROWS : style === "prompts" ? 6 : 0);
    return { pages, warnings: warningsOf(warnings, front, backF, ...insides), layout: lay };
  }

  return {
    id: "guest-book",
    kind: "guest-book",
    name: "Guest book",
    supports: { events: ALL_EVENTS, langs: LANGS },
    papers: PAPERS,
    defaultPaper: "a4-landscape",
    // a page each, so it can take the studio bleed
    bleed: true,
    stocks: tokens.stocks.map((s) => s.id),
    options,
    textKeys: TEXT_KEYS,
    render,
  };
}
