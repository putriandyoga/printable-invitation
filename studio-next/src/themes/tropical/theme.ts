import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: "tropical",
  name: "Tropical Bali",
  description: "Lush and elegant in deep green and warm gold: monstera and palm leaves with white frangipani in the notches of a ticket card, a beaded canang border and a calm centre",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/tropical/fonts.css",
  preview: "/themes/tropical/preview.png",
  displayFont: "'Tropical Script', cursive",
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces("tropical", tokens, art) as PieceModule[],
};

export default theme;
