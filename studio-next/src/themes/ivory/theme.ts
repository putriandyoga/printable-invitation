import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: "ivory",
  name: "Ivory Script",
  description: "Typographic minimalism on ivory: high-contrast Bodoni names, Caslon text and Pinyon script within a hairline double frame, with a monogram wreath of fine lines and no florals",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/ivory/fonts.css",
  preview: "/themes/ivory/preview.png",
  displayFont: "'Pinyon Script', cursive",
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces("ivory", tokens, art) as PieceModule[],
};

export default theme;
