// Fixture (ported from studio/test/fixtures/themes/mini): an SVG piece with the studio bleed.
const card = {
  id: "card",
  name: "Card",
  kind: "extra",
  supports: { events: ["resepsi"], langs: ["en"] },
  papers: [{ id: "a5", w: 148, h: 210 }],
  bleed: true,
  stocks: ["white"],
  options: [],
  textKeys: ["greeting"],
  render(ctx) {
    const name = ctx.project.couple.bride.short;
    return {
      pages: [{ w: 148, h: 210, svg: `<text>${ctx.texts.greeting} ${name}</text>` }],
      warnings: [],
    };
  },
};

export default card;
