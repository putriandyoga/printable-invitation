// Browser only (called from a piece's fit(root), which print.js runs once per HTML page).
// The invitation pages' text fitting, ported from aa-undangan-bigger.html: fitText (data-fit
// elements shrink to one line, else wrap; the times share one size), placeNotes (the nickname note
// over the name), fitFamilies (the family list stays inside its column) and fitBack (the back
// announcement scales down to fit its area); the folded invitation (invitation-v1.html) adds
// fitFamiliesFolded and fitQuote. Each takes the page's root (a ShadowRoot or element).
const MM = 96 / 25.4;
const all = (root, sel) => Array.from(root.querySelectorAll(sel));

// Every [data-fit] element: start at data-max mm and shrink by 0.3 mm while it is wider than its
// box, down to data-min; still too wide -> it may wrap (class "wrap"). skip: a selector to leave alone.
export function fitText(root, { skip } = {}) {
  for (const el of all(root, "[data-fit]")) {
    if (el.hidden || (skip && el.matches(skip))) continue;
    const max = parseFloat(el.dataset.max);
    const min = parseFloat(el.dataset.min || 4);
    el.classList.remove("wrap");
    el.style.whiteSpace = "";
    let size = max;
    el.style.fontSize = size + "mm";
    const limit = el.clientWidth || el.parentElement.clientWidth;
    while (el.scrollWidth > limit + 1 && size > min) {
      size -= 0.3;
      el.style.fontSize = size + "mm";
    }
    if (el.scrollWidth > limit + 1) {
      el.style.whiteSpace = "normal";
      el.classList.add("wrap");
    }
  }
  // the times in one block always share the same (smallest) size
  for (const g of all(root, ".times")) {
    const els = all(g, ".tm").filter((e) => !e.hidden);
    if (!els.length) continue;
    const m = Math.min(...els.map((e) => parseFloat(e.style.fontSize)));
    els.forEach((e) => (e.style.fontSize = m + "mm"));
  }
}

// The sticky / hand note sits over the middle of the name (over the title when the name wraps).
export function placeNotes(root) {
  for (const wrap of all(root, ".nm-wrap[data-person]")) {
    const note = wrap.querySelector(".postit");
    const nt = wrap.querySelector(".nmtxt");
    const et = wrap.querySelector(".etitle");
    if (!note || !nt || note.hidden || note.classList.contains("pos-below")) continue;
    const wrapped = nt.getClientRects().length > 1;
    const x = et
      ? wrapped
        ? et.offsetLeft + et.offsetWidth / 2
        : (nt.offsetLeft + nt.offsetWidth + et.offsetLeft) / 2
      : nt.offsetLeft + nt.offsetWidth / 2;
    note.style.left = x + "px";
  }
}

// The family list (.tm-block in each panel) shrinks from 3 mm by 0.1 mm down to 2.5 mm while it is
// taller than its block; still too tall -> class "over" (a screen-only outline).
export function fitFamilies(root, { panel = ".bk" } = {}) {
  for (const p of all(root, panel)) {
    const block = p.querySelector(".tm-block");
    const list = p.querySelector(".tm-list");
    if (!block || !list || block.hidden) continue;
    list.style.removeProperty("--tm-size");
    let size = 3;
    while (block.scrollHeight > block.clientHeight + 1 && size > 2.5) {
      size -= 0.1;
      list.style.setProperty("--tm-size", size.toFixed(1) + "mm");
    }
    block.classList.toggle("over", block.scrollHeight > block.clientHeight + 1);
  }
}

// The announcement's children (in top) plus 2 mm gaps must fit the area: --k on the panel scales
// the text down by 0.02 steps, not below 0.7.
export function fitBack(root, { panel = ".bk", top = ".bk-top", minGap = 2, minK = 0.7 } = {}) {
  const MIN_GAP = minGap * MM;
  for (const p of all(root, panel)) {
    const area = p.querySelector(top);
    if (!area) continue;
    const kids = Array.from(area.children);
    let k = 1;
    p.style.setProperty("--k", k);
    const fits = () =>
      kids.reduce((a, c) => a + c.offsetHeight, 0) + (kids.length - 1) * MIN_GAP <= area.clientHeight &&
      area.scrollHeight <= area.clientHeight + 1;
    while (!fits() && k > minK) {
      k = Math.round((k - 0.02) * 100) / 100;
      p.style.setProperty("--k", k);
    }
  }
}

// The folded page's family list (on the back cover, under the initials): its bottom stays above
// limit mm from the top of the panel's .content (clear of the bottom corner flowers). It shrinks
// from 4.8 mm by 0.2 mm down to 4.2 mm, then falls back to two columns (class "cols").
export function fitFamiliesFolded(root, { panel = ".panel.back", limit = 172 } = {}) {
  for (const p of all(root, panel)) {
    const block = p.querySelector(".tm-block");
    const list = p.querySelector(".tm-list");
    if (!block || !list || block.hidden) continue;
    const LIMIT = limit * MM;
    list.classList.remove("cols");
    list.style.removeProperty("--tm-size");
    const bottom = () => list.offsetTop + list.offsetHeight; // offsetTop from the positioned .content box
    let size = 4.8;
    while (bottom() > LIMIT && size > 4.2) {
      size = Math.round((size - 0.2) * 10) / 10;
      list.style.setProperty("--tm-size", size + "mm");
    }
    if (bottom() > LIMIT) list.classList.add("cols");
  }
}

// The folded page's back cover quote: from 9 mm down by 0.3 mm (not below 4 mm) while it is
// taller or wider than its box.
export function fitQuote(root, { selector = ".qtext" } = {}) {
  for (const qt of all(root, selector)) {
    let qs = 9;
    qt.style.fontSize = qs + "mm";
    while ((qt.scrollHeight > qt.clientHeight + 1 || qt.scrollWidth > qt.clientWidth + 1) && qs > 4) {
      qs -= 0.3;
      qt.style.fontSize = qs + "mm";
    }
  }
}

// Not in the folded page, which lets a long announcement run off the panel: when the announcement's
// groups plus minGap mm gaps are taller than the .content box (inside its padding), --k on the panel
// (the css zooms the groups by it) goes down by 0.02 steps, not below minK. At --k 1 nothing changes.
export function fitAnnouncement(root, { panel = ".panel.ann", minGap = 2, minK = 0.7 } = {}) {
  for (const p of all(root, panel)) {
    const area = p.querySelector(".content");
    if (!area) continue;
    const kids = Array.from(area.children);
    const cs = getComputedStyle(area);
    const room = () => area.getBoundingClientRect().height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const fits = () => kids.reduce((a, c) => a + c.getBoundingClientRect().height, 0) + (kids.length - 1) * minGap * MM <= room() + 0.5;
    let k = 1;
    p.style.setProperty("--k", k);
    while (!fits() && k > minK) {
      k = Math.round((k - 0.02) * 100) / 100;
      p.style.setProperty("--k", k);
    }
  }
}

// Not in the source pages, which let long names run off the cover: the cover's two names (.cname)
// share one size, from their css size down by 0.3 mm (not below min mm) while a line of either is
// wider than its box or the two take more height than one line each at the css size (so the date,
// the guest label and the apology below them keep their place). Names that fit are left as they are.
export function fitCoverNames(root, { panel = ".panel.front", min = 6 } = {}) {
  for (const p of all(root, panel)) {
    const els = all(p, ".cname");
    if (!els.length) continue;
    els.forEach((e) => (e.style.fontSize = ""));
    const cs = getComputedStyle(els[0]);
    const css = parseFloat(cs.fontSize);
    const line = cs.lineHeight.endsWith("px") ? parseFloat(cs.lineHeight) : css * 1.14;
    const room = els.length * line + 1;
    const over = () => els.some((e) => e.scrollWidth > e.clientWidth + 1) || els.reduce((a, e) => a + e.offsetHeight, 0) > room;
    let size = css / MM;
    while (over() && size > min) {
      size = Math.round((size - 0.3) * 10) / 10;
      els.forEach((e) => (e.style.fontSize = size + "mm"));
    }
  }
}
