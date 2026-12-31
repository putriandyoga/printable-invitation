// Pure ES module: usable from Node and the browser.
// A theme's design tokens (ThemeTokens) and what the core pieces derive from them: the colours for
// a card stock (a "tone"), font families, and the outline of the theme's card shape.
//
// ThemeTokens = {
//   palette: { paper, ink, accent, accent2, muted, line, names?, label?, script? },   // hex colours;
//            // label: the small capital labels (event labels, menu courses, the quote's author);
//            // defaults to the accent. Set it when the accent is too pale for small text. A stock
//            // sets its own as labelColor (a stock's `label` is its name).
//            // script: the small script lines ("dengan", "With love,", the bismillah); defaults to
//            // the accent, or to the label colour where the accent is under 3:1 on the stock. A
//            // stock sets its own as scriptColor.
//   fonts:   { display, serif, sans, script, title? },               // CSS font-family values;
//            // title (the large script titles) defaults to script
//   card:    "rect" | "arch" | "scallop" | "ticket" | "deco",
//   stocks:  [{ id, label, color, ink?, names?, accent?, accent2?, muted?, line?, labelColor?, scriptColor?, dayColor? }],
//            // dayColor: the disc behind the wedding day on the save-the-date calendar; defaults to
//            // the accent2 mixed into the paper
//   type?:   { [role]: { font?, size?, weight?, italic?, caps?, track?, color?, lh?, lhTight?, heading?, opsz? } },  // see layout.js TYPE
//   metrics?: { [fontRole]: { em?, caps?, tnum?, max?, glyphs?, left?, right?, italic?, bold?, boldItalic? } },  // per font
//            // role (title included), see fitText.js EM; a theme measures its own (fontWidths.js);
//            // glyphs: { [char]: em }, the widths of single glyphs (emFor); tnum: a tabular figure's;
//            // max: the width of a character glyphs does not list (the widest measured);
//            // left, right: { [char]: em }, ink past the advance (overhangOf)
//            // italic, bold (600 and up), boldItalic: { em?, caps?, glyphs?, ... } of that style
//   texture?: { backs?, banner? },  // opacity (0-1) of art.pattern inside the frame on the backs of
//                                   // the invitation, save the date and thank-you, and on the banner
//   emblem?: number,                // mm: art.motif drawn above the classic invitation front's first
//                                   // line and the banner's welcome (no photo)
//   bannerCorners?: { tl?, tr?, bl?, br? },  // mm on the banner's 150-unit canvas: the corner squares
//                                   // of the banner without a photo (default 52, 34, 34, 52)
// }

export const CARD_SHAPES = ["rect", "arch", "scallop", "ticket", "deco"];
// the font roles every theme sets, and the optional ones (with the role each defaults to)
export const FONT_ROLES = ["display", "serif", "sans", "script"];
export const OPTIONAL_FONT_ROLES = { title: "script" };
export const PALETTE_KEYS = ["paper", "ink", "accent", "accent2", "muted", "line"];

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const r2 = (n) => Math.round(n * 100) / 100;

// Where a theme's texture pattern can go: the backs of the cards, and the welcome banner.
const TEXTURE_KEYS = ["backs", "banner"];

// What is wrong with a set of tokens, in plain words ([] when they are fine).
export function checkTokens(tokens) {
  const out = [];
  if (!tokens || typeof tokens !== "object") return ["tokens are missing"];
  const p = tokens.palette || {};
  for (const k of PALETTE_KEYS) if (!HEX.test(String(p[k] || ""))) out.push(`palette.${k} must be a hex colour like #1E1E1E`);
  if (p.names != null && !HEX.test(String(p.names))) out.push("palette.names must be a hex colour");
  if (p.label != null && !HEX.test(String(p.label))) out.push("palette.label must be a hex colour");
  if (p.script != null && !HEX.test(String(p.script))) out.push("palette.script must be a hex colour");
  const f = tokens.fonts || {};
  for (const k of FONT_ROLES) if (typeof f[k] !== "string" || !f[k].trim()) out.push(`fonts.${k} must be a CSS font-family`);
  for (const k of Object.keys(OPTIONAL_FONT_ROLES)) if (f[k] != null && (typeof f[k] !== "string" || !f[k].trim())) out.push(`fonts.${k} must be a CSS font-family`);
  if (!CARD_SHAPES.includes(tokens.card)) out.push(`card must be one of ${CARD_SHAPES.join(", ")}`);
  const stocks = tokens.stocks;
  if (!Array.isArray(stocks) || !stocks.length) out.push("stocks must list at least one card stock");
  else {
    const seen = new Set();
    for (const s of stocks) {
      if (!s || !/^[a-z0-9-]+$/.test(String(s.id || ""))) out.push("every stock needs an id of a-z, 0-9 and -");
      else if (seen.has(s.id)) out.push(`stock ${s.id} is listed twice`);
      else seen.add(s.id);
      if (!s || !s.label) out.push(`stock ${s && s.id} needs a label`);
      if (!s || !HEX.test(String(s.color || ""))) out.push(`stock ${s && s.id} needs a hex color`);
      if (s && s.labelColor != null && !HEX.test(String(s.labelColor))) out.push(`stock ${s.id} labelColor must be a hex colour`);
      if (s && s.scriptColor != null && !HEX.test(String(s.scriptColor))) out.push(`stock ${s.id} scriptColor must be a hex colour`);
      if (s && s.dayColor != null && !HEX.test(String(s.dayColor))) out.push(`stock ${s.id} dayColor must be a hex colour`);
    }
  }
  const tex = tokens.texture;
  if (tex != null) {
    if (typeof tex !== "object") out.push("texture must be { backs, banner }");
    else for (const k of Object.keys(tex)) {
      const v = tex[k];
      if (!TEXTURE_KEYS.includes(k)) out.push(`texture.${k} is not a texture: use ${TEXTURE_KEYS.join(" or ")}`);
      else if (typeof v !== "number" || !(v >= 0 && v <= 1)) out.push(`texture.${k} must be an opacity from 0 to 1`);
    }
  }
  const met = tokens.metrics;
  if (met != null && typeof met === "object") {
    const glyphsOf = (name, g) => {
      if (g == null) return;
      if (typeof g !== "object") {
        out.push(`metrics.${name}.glyphs must map characters to widths`);
        return;
      }
      for (const [ch, v] of Object.entries(g)) {
        if (Array.from(ch).length !== 1) out.push(`metrics.${name}.glyphs keys must be single characters`);
        else if (typeof v !== "number" || !(v > 0 && v < 3)) out.push(`metrics.${name}.glyphs.${ch} must be a width in em`);
      }
    };
    // glyphs, capitals text's own (capsGlyphs) and the ink past the advance (left, right) are
    // { char: em }; capsJoin is what two capitals side by side add in mixed case (em)
    const tables = (name, m) => {
      glyphsOf(name, m && m.glyphs);
      for (const k of ["left", "right", "capsGlyphs"]) if (m && m[k] != null) glyphsOf(`${name}.${k}`, m[k]);
      if (m && m.capsJoin != null && !(typeof m.capsJoin === "number" && m.capsJoin >= 0 && m.capsJoin < 1)) out.push(`metrics.${name}.capsJoin must be a width in em`);
      if (m && m.max != null && !(typeof m.max === "number" && m.max > 0 && m.max < 3)) out.push(`metrics.${name}.max must be a width in em`);
    };
    for (const [role, m] of Object.entries(met)) {
      tables(role, m);
      // a style's own widths: { em, caps, glyphs } for the role's italic, bold and bold italic
      for (const v of ["italic", "bold", "boldItalic"]) {
        const sub = m && m[v];
        if (sub == null) continue;
        if (typeof sub !== "object") out.push(`metrics.${role}.${v} must be { em, caps, glyphs }`);
        else tables(`${role}.${v}`, sub);
      }
    }
  }
  if (tokens.emblem != null && !(typeof tokens.emblem === "number" && tokens.emblem >= 0 && tokens.emblem <= 60)) {
    out.push("emblem must be a size in mm from 0 to 60");
  }
  const bc = tokens.bannerCorners;
  if (bc != null) {
    if (typeof bc !== "object") out.push("bannerCorners must be { tl, tr, bl, br }");
    else for (const [k, v] of Object.entries(bc)) {
      if (!["tl", "tr", "bl", "br"].includes(k)) out.push(`bannerCorners.${k} is not a corner (tl, tr, bl, br)`);
      else if (typeof v !== "number" || !(v >= 0 && v <= 75)) out.push(`bannerCorners.${k} must be a size in mm from 0 to 75`);
    }
  }
  return out;
}

// The opacity of the theme's texture on `where` ("backs" | "banner"), 0 when it has none.
export function textureOf(tokens, where) {
  const v = tokens && tokens.texture && tokens.texture[where];
  return typeof v === "number" && v > 0 ? Math.min(1, v) : 0;
}

/* ---------- colour ---------- */
function rgb(hex) {
  let h = String(hex).replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();

// Relative luminance, 0 (black) to 1 (white).
export function luminance(hex) {
  const lin = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = rgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
export const isDark = (hex) => luminance(hex) < 0.18;
// The WCAG contrast ratio of two colours, 1 to 21.
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
// Under this contrast against the paper, an accent is too pale for script lines (and titles) when
// the theme has a darker label colour to give them.
export const SCRIPT_CONTRAST = 3;

// a mixed toward b by t (0 = a, 1 = b).
export function mix(a, b, t) {
  const A = rgb(a);
  const B = rgb(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}

/**
 * The colours a card prints in on one stock: the theme palette with the stock as paper. A stock
 * may set its own ink, names, accent, accent2, muted and line; a stock that is dark where the
 * palette's paper is light (or the other way round) without its own ink swaps ink and paper.
 * Derived: label (small capitals), script (small script lines) and heading (large titles), each
 * the accent unless the theme says otherwise or the accent is too pale on this stock; day (the
 * calendar's wedding-day disc), the stock's dayColor or the accent2 mixed into the paper.
 * @returns {{ paper: string, ink: string, names: string, accent: string, label: string, script: string, heading: string, accent2: string, muted: string, line: string, day: string, dark: boolean, stock: string }}
 */
export function toneFor(tokens, stockId) {
  const p = tokens.palette;
  const stocks = tokens.stocks || [];
  const s = stocks.find((x) => x.id === stockId) || stocks[0] || { id: "", color: p.paper };
  const paper = s.color || p.paper;
  const dark = isDark(paper);
  const flipped = dark !== isDark(p.paper);
  const ink = s.ink || (flipped ? p.paper : p.ink);
  const accent = s.accent || p.accent;
  // the theme's own label colour for this stock: the stock's, else the palette's (not on a stock
  // that flips the paper's tone, where it would vanish)
  const ownLabel = s.labelColor || (!flipped && p.label) || "";
  // an accent too pale for text on this stock gives way to the label colour, when there is one
  const legible = ownLabel && contrast(accent, paper) < SCRIPT_CONTRAST ? ownLabel : accent;
  return {
    paper,
    ink,
    names: s.names || s.ink || (flipped ? p.paper : p.names || p.ink),
    accent,
    // small capital labels: the theme's label colour, else the accent
    label: ownLabel || accent,
    // small script lines: the stock's scriptColor, else palette.script (not on a flipped stock),
    // else the accent, or the label colour where the accent is under 3:1
    script: s.scriptColor || (!flipped && p.script) || legible,
    // large titles: the accent, or the label colour where the accent is under 3:1
    heading: legible,
    accent2: s.accent2 || p.accent2,
    muted: s.muted || (flipped ? mix(ink, paper, 0.25) : p.muted),
    line: s.line || (flipped ? p.accent : p.line),
    day: s.dayColor || mix(paper, s.accent2 || p.accent2, dark ? 0.35 : 0.42),
    dark,
    stock: s.id,
  };
}

// The CSS font-family of a font role; an optional role left out takes the role it defaults to
// (fonts.title -> fonts.script).
export function fontOf(tokens, role) {
  const f = (tokens && tokens.fonts) || {};
  return f[role] || f[OPTIONAL_FONT_ROLES[role]] || f.serif || "serif";
}

/* ---------- card shapes (path data, mm) ---------- */
function rect(x, y, w, h, c) {
  if (!c) return `M${r2(x)} ${r2(y)}H${r2(x + w)}V${r2(y + h)}H${r2(x)}Z`;
  return `M${r2(x + c)} ${r2(y)}H${r2(x + w - c)}A${r2(c)} ${r2(c)} 0 0 1 ${r2(x + w)} ${r2(y + c)}V${r2(y + h - c)}` +
    `A${r2(c)} ${r2(c)} 0 0 1 ${r2(x + w - c)} ${r2(y + h)}H${r2(x + c)}A${r2(c)} ${r2(c)} 0 0 1 ${r2(x)} ${r2(y + h - c)}` +
    `V${r2(y + c)}A${r2(c)} ${r2(c)} 0 0 1 ${r2(x + c)} ${r2(y)}Z`;
}
// A tall window with a round top (the full width is the arch's diameter, capped at 0.8 of the height).
function archPath(x, y, w, h, c = 0) {
  const R = Math.min(w / 2, h * 0.8);
  const k = c ? Math.min(c, w / 6) : 0;
  const sweep = R < w / 2 ? `A${r2(R)} ${r2(R)} 0 0 1 ${r2(x + R)} ${r2(y)}H${r2(x + w - R)}A${r2(R)} ${r2(R)} 0 0 1 ${r2(x + w)} ${r2(y + R)}`
    : `A${r2(R)} ${r2(R)} 0 0 1 ${r2(x + w)} ${r2(y + R)}`;
  return `M${r2(x)} ${r2(y + h - k)}V${r2(y + R)}${sweep}V${r2(y + h - k)}` +
    (k ? `A${r2(k)} ${r2(k)} 0 0 1 ${r2(x + w - k)} ${r2(y + h)}H${r2(x + k)}A${r2(k)} ${r2(k)} 0 0 1 ${r2(x)} ${r2(y + h - k)}` : `V${r2(y + h)}H${r2(x)}`) + "Z";
}
// Scallops bulging outwards along every edge, about `s` mm across.
function scallopPath(x, y, w, h, s = 6) {
  const nx = Math.max(2, Math.round(w / s));
  const ny = Math.max(2, Math.round(h / s));
  const dx = w / nx;
  const dy = h / ny;
  const rx = dx / 2;
  const ry = dy / 2;
  let d = `M${r2(x)} ${r2(y)}`;
  for (let i = 0; i < nx; i++) d += `A${r2(rx)} ${r2(rx)} 0 0 1 ${r2(x + dx * (i + 1))} ${r2(y)}`;
  for (let j = 0; j < ny; j++) d += `A${r2(ry)} ${r2(ry)} 0 0 1 ${r2(x + w)} ${r2(y + dy * (j + 1))}`;
  for (let i = nx - 1; i >= 0; i--) d += `A${r2(rx)} ${r2(rx)} 0 0 1 ${r2(x + dx * i)} ${r2(y + h)}`;
  for (let j = ny - 1; j >= 0; j--) d += `A${r2(ry)} ${r2(ry)} 0 0 1 ${r2(x)} ${r2(y + dy * j)}`;
  return d + "Z";
}
// Concave round notches in the corners, like an admission ticket.
function ticketPath(x, y, w, h, c) {
  const k = r2(c);
  return `M${r2(x + k)} ${r2(y)}H${r2(x + w - k)}A${k} ${k} 0 0 0 ${r2(x + w)} ${r2(y + k)}V${r2(y + h - k)}` +
    `A${k} ${k} 0 0 0 ${r2(x + w - k)} ${r2(y + h)}H${r2(x + k)}A${k} ${k} 0 0 0 ${r2(x)} ${r2(y + h - k)}V${r2(y + k)}A${k} ${k} 0 0 0 ${r2(x + k)} ${r2(y)}Z`;
}
// Art Deco stepped corners: two square steps cut out of each corner.
function decoPath(x, y, w, h, c) {
  const a = r2(c);
  const b = r2(c / 2);
  const X = r2(x + w);
  const Y = r2(y + h);
  return `M${r2(x + a)} ${r2(y)}H${r2(X - a)}V${r2(y + b)}H${r2(X - b)}V${r2(y + a)}H${X}V${r2(Y - a)}H${r2(X - b)}V${r2(Y - b)}H${r2(X - a)}V${Y}` +
    `H${r2(x + a)}V${r2(Y - b)}H${r2(x + b)}V${r2(Y - a)}H${r2(x)}V${r2(y + a)}H${r2(x + b)}V${r2(y + b)}H${r2(x + a)}Z`;
}

/**
 * The outline of a card shape in the box (x, y, w, h), as path data. The core pieces use it for the
 * frame (through the art's frame()) and for photo windows; the trim itself stays a rectangle.
 */
export function shapePath(card, x, y, w, h) {
  const m = Math.min(w, h);
  if (card === "arch") return archPath(x, y, w, h, Math.min(2, m * 0.03));
  if (card === "scallop") return scallopPath(x, y, w, h, Math.max(3, Math.min(7, m * 0.07)));
  if (card === "ticket") return ticketPath(x, y, w, h, Math.max(2.5, Math.min(9, m * 0.09)));
  if (card === "deco") return decoPath(x, y, w, h, Math.max(2.5, Math.min(9, m * 0.08)));
  return rect(x, y, w, h, Math.max(0.6, Math.min(3, m * 0.025)));
}
// A photo window in the theme's shape: arched for arch cards, the plain card shape otherwise
// (scallops read as a soft rounded window).
export function photoShapePath(card, x, y, w, h) {
  if (card === "scallop") return rect(x, y, w, h, Math.min(w, h) * 0.06);
  return shapePath(card, x, y, w, h);
}
export { rect as rectPath };
