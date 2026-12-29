// The piece contract mirrors the old studio's (studio/web/print.js renderInto, studio/server/themes.js).

export type PieceKind =
  | "invitation" | "save-the-date" | "brochure" | "guest-book" | "wish-cards" | "welcome-banner"
  | "thank-you" | "table-numbers" | "menu" | "favor-tags" | "photo-prints" | "extra";

export const PIECE_KINDS: readonly PieceKind[] = [
  "invitation", "save-the-date", "brochure", "guest-book", "wish-cards", "welcome-banner",
  "thank-you", "table-numbers", "menu", "favor-tags", "photo-prints", "extra",
];

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Project = Record<string, any>;
export type Paper = { id: string; name?: string; w?: number; h?: number; [k: string]: any };
export type Stock = { id: string; label: string; color: string };

export type RenderCtx = {
  project: Project;
  texts: Record<string, any>;
  options: Record<string, any>;
  paper: Paper;
  lang: string;
  theme: ThemeEntry;
  assetUrl: (file: string) => string;
};

// A page is SVG (svg markup, not necessarily wrapped in <svg>) or HTML (rendered in a shadow root).
export type RenderedPage = { w: number; h: number; svg?: string; html?: string; label?: string; [k: string]: any };
export type RenderResult = { pages: RenderedPage[]; warnings?: string[] };

export type PieceModule = {
  id: string;
  name: string;
  kind: PieceKind;
  supports: { events?: string[]; langs?: string[] };
  papers: Paper[];
  paperFor?: (options: Record<string, any>) => Paper;
  /** The sheet the PDF really prints on with these options (a turned sheet for the home-printer margin). */
  sheetFor?: (paper: Paper, options: Record<string, any>) => Paper;
  defaultPaper?: string;
  bleed: boolean | "own" | string;
  /** Why a piece without bleed has none, to finish "<name> is …"; default "printed several to a sheet". */
  noBleed?: string;
  stocks: string[];
  options: any[];
  textKeys: string[];
  render: (ctx: RenderCtx) => RenderResult;
  /** Built by makeCorePieces (not a theme's own piece). */
  core?: boolean;
  css?: string;
  fit?: (root: ShadowRoot) => void;
  [k: string]: any;
};

export type ThemeTokens = Record<string, any>;

export type ThemeEntry = {
  id: string;
  name: string;
  description: string;
  stocks: Stock[];
  fontsHref: string;
  preview: string;
  texts: Record<string, any>;
  pieces: PieceModule[];
  tokens?: ThemeTokens;
  /** CSS font-family for names on cards; the font comes from fontsHref. */
  displayFont?: string;
  /** The wizard hints that this theme suits Islamic wording. */
  suggestsIslamic?: boolean;
};

export type PublicPiece = {
  id: string; name: string; kind: PieceKind; papers: Paper[]; supports: PieceModule["supports"];
  bleed: PieceModule["bleed"]; stocks: string[]; options: any[]; textKeys: string[];
  defaultPaper?: string; paperFor?: true; core?: true;
};
export type PublicTheme = Omit<ThemeEntry, "texts" | "pieces"> & { pieces: PublicPiece[] };
