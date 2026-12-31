import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: "hydrangea",
  name: "Hydrangea Blue",
  description: "Cool and serene in dusty blue: hydrangea heads of translucent four-petal florets with a few sage leaves in the corners, a silver hairline with pearl dots on a scalloped card and a calm centre",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/hydrangea/fonts.css",
  preview: "/themes/hydrangea/preview.png",
  displayFont: "'Alex Brush', cursive",
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces("hydrangea", tokens, art) as PieceModule[],
};

export default theme;
