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
import type { PieceModule, PublicTheme, ThemeEntry } from "./types";

const sunflower: ThemeEntry = {
  id: "sunflower",
  name: "Sunflower Romance",
  description: "White card with sage frames and flat sunflower bouquets, like the invitation, and a few pieces on mahogany",
  stocks: [
    { id: "ivory", label: "White card", color: "#FFFFFF" },
    { id: "mahogany", label: "Mahogany card", color: "#542B2B" },
  ],
  fontsHref: "/themes/sunflower/fonts.css",
  preview: "/themes/sunflower/preview.png",
  displayFont: "'Dancing Script', cursive",
  texts: sunflowerTexts,
  pieces: [
    keepsakeSet, wishCards, dateNight, guestBook, votingPoster, welcomeBanner,
    invitationFlat, invitationFolded, keepsakeProps, keepsakePropsGold,
  ] as PieceModule[],
};

// Static imports: there is no filesystem scan.
const THEMES: ThemeEntry[] = [sunflower];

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
      ...(p.defaultPaper ? { defaultPaper: p.defaultPaper } : {}),
      ...(typeof p.paperFor === "function" ? { paperFor: true as const } : {}),
    })),
  };
}
