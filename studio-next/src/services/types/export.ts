/** One exported PDF in a couple's exports/ folder. */
export type ExportFile = { name: string; size: number; modified: string; cmyk: boolean; bleed: boolean };

/** What one piece's export gave. files are "exports/<name>". */
export type ExportPieceResult = {
  pieceId: string; name: string; files: string[]; warnings: string[]; error?: string;
  /** "browser_missing": the PDF maker (Playwright's Chromium) isn't installed. */
  code?: string;
};

export type ExportResponse = { files: string[]; warnings: string[]; results: ExportPieceResult[] };

export type ExportRequest = { pieces?: string[]; cmyk: boolean; bleed: boolean };

/** GET /api/settings */
export type StudioSettings = {
  dataDir: string;
  ghostscript: { found: boolean; path: string | null };
  version: string;
  platform: string;
  /** "Open folder" works only on the studio's own computer. */
  canOpenFolder: boolean;
};
