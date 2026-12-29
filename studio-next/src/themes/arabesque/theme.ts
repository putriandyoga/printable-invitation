import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: "arabesque",
  name: "Emerald Arabesque",
  description: "Refined and serene in deep emerald and gold on parchment: a mihrab arch in a gold border, gold arabesque vine scrolls in its spandrels and corners, and a faint eight-point star lattice",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/arabesque/fonts.css",
  preview: "/themes/arabesque/preview.png",
  displayFont: "'Cinzel Decorative', serif",
  suggestsIslamic: true,
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces("arabesque", tokens, art) as PieceModule[],
};

export default theme;
