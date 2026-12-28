import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: "kawung",
  name: "Kawung Heritage",
  description: "Sogan batik in deep browns and soft gold: a gunungan crest, a faint kawung grid on the backs and parang strips on the frame",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/kawung/fonts.css",
  preview: "/themes/kawung/preview.png",
  displayFont: "'Great Vibes', cursive",
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces("kawung", tokens, art) as PieceModule[],
};

export default theme;
