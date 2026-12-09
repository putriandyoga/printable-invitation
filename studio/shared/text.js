// Pure ES module: usable from Node and the browser.
// Text templates for pieces: fill("Untuk {bride} & {groom}", textVars(project, lang)).
// fill works on raw text; escape the result (escHtml, or the piece's esc) when it is inserted.
import { dateWords } from "./dates.js";
import { firstDate } from "./events.js";

const HTML_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escHtml = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => HTML_ESC[c]);

export function fill(template, vars) {
  return String(template == null ? "" : template).replace(/\{(\w+)\}/g, (m, name) =>
    vars && Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m);
}

const upper = (s) => String(s || "").toLocaleUpperCase("id");

export function textVars(project, lang) {
  const couple = (project && project.couple) || {};
  const bride = (couple.bride && couple.bride.short) || "";
  const groom = (couple.groom && couple.groom.short) || "";
  const iso = firstDate(project && project.events);
  const id = dateWords(iso, "id");
  const en = dateWords(iso, "en");
  const own = lang === "id" ? id : en;
  const dateId = id ? id.short : "";
  const dateEn = en ? en.short : "";
  const date = own ? own.short : "";
  const initial = (s) => upper(String(s).trim().charAt(0));
  return {
    bride,
    groom,
    BRIDE: upper(bride),
    GROOM: upper(groom),
    brideFull: (couple.bride && couple.bride.full) || bride,
    groomFull: (couple.groom && couple.groom.full) || groom,
    date,
    dateId,
    dateEn,
    DATE: upper(date),
    DATE_ID: upper(dateId),
    DATE_EN: upper(dateEn),
    dayDate: own ? own.long : "",
    dots: own ? [String(own.day).padStart(2, "0"), iso.slice(5, 7), String(own.year)].join(" · ") : "",
    initials: [initial(bride), initial(groom)].filter(Boolean).join(" & "),
  };
}
