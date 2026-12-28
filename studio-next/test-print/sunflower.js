// The Sunflower theme for Node-side rendering in the print suite (the registry is TypeScript, so
// the print suite builds the same entry from the theme's plain modules).
import texts from "../src/themes/sunflower/texts.js";
import keepsakeSet from "../src/themes/sunflower/pieces/keepsake-set.js";
import wishCards from "../src/themes/sunflower/pieces/wish-cards.js";
import dateNight from "../src/themes/sunflower/pieces/date-night.js";
import guestBook from "../src/themes/sunflower/pieces/guest-book.js";
import votingPoster from "../src/themes/sunflower/pieces/voting-poster.js";
import welcomeBanner from "../src/themes/sunflower/pieces/welcome-banner.js";
import invitationFlat from "../src/themes/sunflower/pieces/invitation-flat.js";
import invitationFolded from "../src/themes/sunflower/pieces/invitation-folded.js";
import keepsakeProps from "../src/themes/sunflower/pieces/keepsake-props.js";
import keepsakePropsGold from "../src/themes/sunflower/pieces/keepsake-props-gold.js";

export const theme = {
  id: "sunflower",
  name: "Sunflower Romance",
  fontsHref: "/themes/sunflower/fonts.css",
  texts,
  pieces: [keepsakeSet, wishCards, dateNight, guestBook, votingPoster, welcomeBanner, invitationFlat, invitationFolded, keepsakeProps, keepsakePropsGold],
};
export const errors = [];
