import { ProjectError } from "@/engine/project.js";
import { noBleedReason, pieceEntry } from "@/engine/options.js";
import { exportPiece, planExport } from "@/server/export";
import { getTheme } from "@/themes/registry";
import { getStore } from "@/server/projects";
import { errorResponse, fail, json, readJson } from "@/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const yes = (v: unknown) => v === true || v === 1 || v === "1";

type PieceResult = { pieceId: string; name: string; files: string[]; warnings: string[]; error?: string; code?: string };

// POST {pieces?: string[], cmyk: boolean, bleed: boolean, paper?: string}
// - pieces: the pieces to export, in order; left out, every piece ticked "in this order", in the
//   theme's order.
// - paper: only with a single piece; otherwise each piece prints on its saved (or default) paper.
// - bleed: the studio's 3 mm bleed, for the pieces that take it. A piece without bleed (most are
//   printed several to a sheet) is exported without it and says why; the banner keeps its own.
// Answers {files, warnings, results: [{pieceId, name, files, warnings, error?, code?}]}: files and
// warnings of every piece together, and per piece. 400 when a piece or paper is wrong (nothing
// is exported); 500 when no piece could be exported.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await readJson(req);
    if (!body) return fail("Send the export choices as JSON", "invalid");
    const project = await getStore().get(id);
    let pieceIds: string[];
    if (body.pieces === undefined) {
      const theme = getTheme(project.themeId);
      pieceIds = (theme?.pieces ?? []).filter((p) => pieceEntry(project, p.id).inOrder).map((p) => p.id);
      if (!pieceIds.length) throw new ProjectError("No piece is ticked for this order yet. Tick pieces in the Pieces tab first.");
    } else if (Array.isArray(body.pieces) && body.pieces.length && body.pieces.every((p: unknown) => typeof p === "string")) {
      pieceIds = [...new Set<string>(body.pieces)];
    } else {
      throw new ProjectError("pieces must be a list of piece ids");
    }
    if (body.paper !== undefined && (typeof body.paper !== "string" || pieceIds.length !== 1)) {
      throw new ProjectError("A paper can only be chosen when exporting one piece");
    }
    const bleed = yes(body.bleed);
    const cmyk = yes(body.cmyk);
    // check every piece first, so a wrong id exports nothing
    const plans = pieceIds.map((pieceId) => {
      const piece = planExport(project, { pieceId, paperId: body.paper }).piece;
      return { pieceId, piece, bleed: bleed && piece.bleed === true };
    });

    const results: PieceResult[] = [];
    for (const { pieceId, piece, bleed: withBleed } of plans) {
      const note = bleed && !piece.bleed ? [`${piece.name} is ${noBleedReason(piece)}, so it was exported without bleed.`] : [];
      try {
        const out = await exportPiece({ projectId: id, pieceId, paperId: body.paper, bleed: withBleed, cmyk });
        results.push({ pieceId, name: piece.name, files: out.files, warnings: [...note, ...out.warnings] });
      } catch (e) {
        const code = (e as { code?: unknown } | null)?.code === "browser_missing" ? { code: "browser_missing" } : {};
        results.push({ pieceId, name: piece.name, files: [], warnings: note, error: e instanceof Error ? e.message : String(e), ...code });
      }
    }
    const files = results.flatMap((r) => r.files);
    const warnings = results.flatMap((r) => r.warnings);
    const failed = results.filter((r) => r.error);
    if (failed.length === results.length) {
      // the PDF maker missing is said once, as it is, not per piece
      if (failed[0].code === "browser_missing") return json({ error: failed[0].error, code: "browser_missing", files, warnings, results }, 500);
      return json({ error: `${failed[0].name}: ${failed[0].error}`, code: "export_failed", files, warnings, results }, 500);
    }
    return json({ files, warnings, results });
  } catch (e) {
    return errorResponse(e);
  }
}
