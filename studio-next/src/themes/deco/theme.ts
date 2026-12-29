import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: "deco",
  name: "Midnight Deco",
  description: "Art Deco in gold on midnight navy: fans in stepped corners, a sunburst monogram badge and precise, symmetric gold hairlines, with an ivory stock for gold and navy ink",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/deco/fonts.css",
  preview: "/themes/deco/preview.png",
  displayFont: "'Poiret One', sans-serif",
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces("deco", tokens, art) as PieceModule[],
};

export default theme;
