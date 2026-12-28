// Pure ES module: usable from Node and the browser.
export function eventCombo(events) {
  const types = (events || []).map((e) => e && e.type);
  const set = new Set(types);
  if (types.length === 2 && set.size === 2 && set.has("akad") && set.has("resepsi")) return "akad+resepsi";
  if (types.length === 1 && types[0] === "resepsi") return "resepsi";
  return "other";
}

export function firstDate(events) {
  const dates = (events || []).map((e) => e && e.date).filter(Boolean).sort();
  return dates[0] || "";
}
