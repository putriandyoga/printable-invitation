import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: "boho",
  name: "Terracotta Boho",
  description: "Warm modern boho in terracotta and sand: an arch card lined like a sun arch, soft pampas plumes, dried palm spears and fan palms gathered in the corners, and a rising sun over the names",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/boho/fonts.css",
  preview: "/themes/boho/preview.png",
  displayFont: "'Boho Script', cursive",
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces("boho", tokens, art) as PieceModule[],
};

export default theme;
