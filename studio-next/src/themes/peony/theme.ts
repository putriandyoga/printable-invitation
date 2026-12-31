import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: "peony",
  name: "Dusty Rose Peony",
  description: "Romantic dusty rose on blush: layered peony clusters with translucent petals in the corners, a rose-gold hairline on a scalloped card and a calm centre",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/peony/fonts.css",
  preview: "/themes/peony/preview.png",
  displayFont: "'Peony Script', cursive",
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces("peony", tokens, art) as PieceModule[],
};

export default theme;
