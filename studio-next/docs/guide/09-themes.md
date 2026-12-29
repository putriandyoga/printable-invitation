# Themes

A theme is the set of colours, fonts and drawings. The studio lays out the pieces; the theme gives them their character.

## Look through them

Open **Themes**, then click one to see all its pieces with a sample couple. If it has several card stocks, you can switch between them. **Use this theme** starts a new couple with it.

![The Themes page](img/themes.png)

![One theme with all its pieces](img/theme-detail.png)

To change the theme of a couple you already have, see [Pieces and options](05-pieces-and-options.md).

## Adding a new theme

This is a job for a developer. In a terminal in the `studio-next` folder:

1. `bun scripts/new-theme.mjs mytheme "My Theme"` creates a working placeholder theme and adds it to the list.
2. Edit its colours, fonts, drawings and wording.
3. Check it with `bun run test`, `bun run test:print` and `bun scripts/theme-sheet.mjs mytheme`.

The full instructions, including the fonts and the quality bar, are in `src/themes/README.md`.

## Selling the templates

- The fonts are under the SIL Open Font License (OFL). The licence file for each font is kept with the theme in `public/themes`.
- The font files in the studio are cut down to the letters the studio needs, and keep their original family names.
- The PDFs embed the fonts they use. That is allowed, so you can sell the PDFs and printed cards.
- Do not sell or hand out the font files themselves.
- The repository `putriandyoga/printable-invitation` was public when this guide was written, so anyone could see your designs. Before you sell, make it private: on github.com open the repository, go to **Settings**, then **General**, scroll to **Danger Zone**, and choose **Change visibility**.
