import type { Paper } from "@/themes/types";

/** A paper's name on screen: "a4-landscape" reads "A4 landscape". */
export const paperName = (p: Paper) =>
  p.name || p.id.split("-").map((part, i) => (i === 0 ? part.toUpperCase() : part)).join(" ");

/** A paper chip: "A4, 210 × 297 mm". */
export const paperLabel = (p: Paper) => `${paperName(p)}, ${p.w} × ${p.h} mm`;
