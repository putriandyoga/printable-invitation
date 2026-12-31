import sunflowerTexts from "./sunflower/texts.js";
import keepsakeSet from "./sunflower/pieces/keepsake-set.js";
import wishCards from "./sunflower/pieces/wish-cards.js";
import dateNight from "./sunflower/pieces/date-night.js";
import guestBook from "./sunflower/pieces/guest-book.js";
import votingPoster from "./sunflower/pieces/voting-poster.js";
import welcomeBanner from "./sunflower/pieces/welcome-banner.js";
import invitationFlat from "./sunflower/pieces/invitation-flat.js";
import invitationFolded from "./sunflower/pieces/invitation-folded.js";
import keepsakeProps from "./sunflower/pieces/keepsake-props.js";
import keepsakePropsGold from "./sunflower/pieces/keepsake-props-gold.js";
import sunflowerCoreArt, { tokens as sunflowerTokens } from "./sunflower/core-art.js";
import { makeCorePieces } from "@/engine/core/makeCorePieces.js";
import { withCoreTexts } from "@/engine/core/texts.js";
import type { PieceModule, PublicTheme, ThemeEntry } from "./types";
import kawungTheme from "./kawung/theme";
import eucalyptusTheme from "./eucalyptus/theme";
import peonyTheme from "./peony/theme";
import decoTheme from "./deco/theme";
import bohoTheme from "./boho/theme";
import ivoryTheme from "./ivory/theme";
import hydrangeaTheme from "./hydrangea/theme";
import tropicalTheme from "./tropical/theme";
import arabesqueTheme from "./arabesque/theme";
// new-theme:imports (scripts/new-theme.mjs adds a line above this one)

const sunflowerBespoke = [
  keepsakeSet, wishCards, dateNight, guestBook, votingPoster, welcomeBanner,
  invitationFlat, invitationFolded, keepsakeProps, keepsakePropsGold,
] as PieceModule[];
// The core pieces for the kinds Sunflower has no bespoke piece of, drawn with Sunflower's art.
// Sunflower keeps its own invitations, guest book, wish cards and welcome banner.
const sunflowerCore = makeCorePieces("sunflower", sunflowerTokens, sunflowerCoreArt, {
  only: ["save-the-date", "brochure", "thank-you", "table-numbers", "menu", "favor-tags", "photo-prints"],
}) as PieceModule[];

const sunflower: ThemeEntry = {
  id: "sunflower",
  name: "Sunflower Romance",
  description: "White card with sage frames and flat sunflower bouquets, like the invitation, and a few pieces on mahogany",
  stocks: sunflowerTokens.stocks.map(({ id, label, color }) => ({ id, label, color })),
  fontsHref: "/themes/sunflower/fonts.css",
  preview: "/themes/sunflower/preview.png",
  displayFont: "'Dancing Script', cursive",
  texts: withCoreTexts(sunflowerTexts),
  tokens: sunflowerTokens,
  pieces: [...sunflowerBespoke, ...sunflowerCore],
};

// Static imports: there is no filesystem scan.
const THEMES: ThemeEntry[] = [
  sunflower,
  kawungTheme,
  eucalyptusTheme,
  peonyTheme,
  decoTheme,
  bohoTheme,
  ivoryTheme,
  hydrangeaTheme,
  tropicalTheme,
  arabesqueTheme,
  // new-theme:themes
];

export function listThemes(): ThemeEntry[] {
  return THEMES;
}

export function getTheme(id: string): ThemeEntry | undefined {
  return THEMES.find((t) => t.id === id);
}

// JSON-safe summary: no functions, no texts. Mirrors the old studio's publicTheme.
export function publicTheme(theme: ThemeEntry): PublicTheme {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { texts, pieces, ...rest } = theme;
  return {
    ...rest,
    ...(theme.suggestsIslamic ? { suggestsIslamic: true } : {}),
    ...(theme.displayFont ? { displayFont: theme.displayFont } : {}),
    pieces: pieces.map((p) => ({
      id: p.id, name: p.name, kind: p.kind, papers: p.papers, supports: p.supports, bleed: p.bleed,
      stocks: p.stocks, options: p.options, textKeys: p.textKeys,
      ...(p.core ? { core: true as const } : {}),
      ...(p.defaultPaper ? { defaultPaper: p.defaultPaper } : {}),
      ...(typeof p.paperFor === "function" ? { paperFor: true as const } : {}),
    })),
  };
}
