// Pure ES module: usable from Node and the browser.
// The "who" tick row of the Sunflower wish cards and the guest book's "Prompts" cards
// ("[] Bride  [] Groom  [] Both"): names that make it too long for its card first shrink together,
// down to 7 pt, then wrap downward under their boxes, so they never print over the question above.

import { MIN_MM } from "./wrap.js";

// The wrapped row's css, for a page whose class is `page` (".wc-page", ".gb-page").
export const checkRowCss = (page) => `
${page} .row.chk.wrap { height: auto; min-height: 7mm; align-items: flex-start; padding-top: 2.2mm; }
${page} .row.chk.wrap b { margin-bottom: 0; }
${page} .row.chk.wrap em { white-space: normal; line-height: 1.1; }
`;

// The piece's fit hook: run on the laid-out page. keep: the rows of a card with no room under
// them (the guest book's) make room for a wrapped row from their blank writing lines.
export function fitCheckRows(root, { keep = false } = {}) {
  for (const row of root.querySelectorAll(".row.chk")) {
    const ems = [...row.querySelectorAll("em")];
    row.classList.remove("wrap");
    ems.forEach((e) => { e.style.fontSize = ""; e.style.whiteSpace = "nowrap"; });
    const over = () => row.scrollWidth > row.clientWidth + 1;
    let size = 4.6;
    while (over() && size > MIN_MM + 0.001) {
      size = Math.max(MIN_MM, Math.round((size - 0.1) * 100) / 100);
      ems.forEach((e) => (e.style.fontSize = size + "mm"));
    }
    if (!over()) continue;
    row.classList.add("wrap");
    // names wrap at their spaces; one word ("Dua-duanya") is not broken at its hyphen
    ems.forEach((e) => (e.style.whiteSpace = /\s/.test(e.textContent.trim()) ? "" : "nowrap"));
    if (keep) keepInCard(row);
  }
}

// A wrapped row is taller: if the card's rows (.pc-in, inside its padding) no longer hold it, the
// blank writing lines above it give up the difference between them (each keeps 5.5 mm).
function keepInCard(row) {
  const box = row.closest(".pc-in");
  if (!box) return;
  const mm = box.getBoundingClientRect().height / (box.offsetHeight || 1) * (96 / 25.4); // px per mm on screen
  const bottom = () => row.getBoundingClientRect().bottom;
  const inner = () => {
    const r = box.getBoundingClientRect();
    return r.bottom - parseFloat(getComputedStyle(box).paddingBottom) * (r.height / (box.offsetHeight || 1));
  };
  const lines = [...box.querySelectorAll(".row.msg")].filter((r) => !r.querySelector("span"));
  const over = bottom() - inner();
  if (over <= 0 || !lines.length) return;
  const each = over / mm / lines.length;
  for (const l of lines) {
    const h = l.getBoundingClientRect().height / mm;
    l.style.height = Math.max(5.5, h - each).toFixed(2) + "mm";
  }
}
