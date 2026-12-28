// The mini fixture theme as a registry entry (the old fixture's theme.json), for renderPages in
// the browser. fontsHref points at the Sunflower fonts so document.fonts has faces to load.
import themeTexts from "./texts.js";
import card from "./pieces/card.js";
import htmlCard from "./pieces/html-card.js";

const mini = {
  id: "mini",
  name: "Mini",
  description: "Tiny fixture theme",
  stocks: [{ id: "white", label: "White", color: "#ffffff" }],
  fontsHref: "/themes/sunflower/fonts.css",
  preview: "",
  texts: themeTexts,
  pieces: [card, htmlCard],
};

export default mini;
