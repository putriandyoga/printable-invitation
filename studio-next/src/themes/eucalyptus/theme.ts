import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, ThemeEntry } from "../types";
import art, { tokens } from "./core-art.js";
import texts from "./texts.js";

export const theme: ThemeEntry = {
  id: "eucalyptus",
  name: "Eucalyptus Sage",
  description: "Modern botanical line art in sage and ivory: an arched card, fine eucalyptus and olive sprigs, a single sprig divider and plenty of air",
  stocks: tokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/eucalyptus/fonts.css",
  preview: "/themes/eucalyptus/preview.png",
  displayFont: "'Allura', cursive",
  texts: withCoreTexts(texts),
  tokens,
  pieces: makeCorePieces("eucalyptus", tokens, art) as PieceModule[],
};

export default theme;
