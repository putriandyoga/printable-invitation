import type { PieceKind } from "@/themes/types";

/** What each kind of piece is called on screen. */
export const KIND_LABELS: Record<PieceKind, string> = {
  invitation: "Invitation",
  "save-the-date": "Save the date",
  brochure: "Brochure",
  "guest-book": "Guest book",
  "wish-cards": "Wish cards",
  "welcome-banner": "Welcome banner",
  "thank-you": "Thank you",
  "table-numbers": "Table numbers",
  menu: "Menu",
  "favor-tags": "Favor tags",
  "photo-prints": "Photo prints",
  extra: "Extra",
};

export const kindLabel = (kind: string) => KIND_LABELS[kind as PieceKind] ?? kind;

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * The kind to show in a piece's badge, or null when the name already says it: "Menu cards" is a
 * menu and "Thank-you cards" a thank you, so only "Keepsake set" shows "Extra".
 */
export function kindBadge(piece: { name: string; kind: string }): string | null {
  const label = kindLabel(piece.kind);
  const kind = words(label);
  const name = words(piece.name);
  return name === kind || name.startsWith(`${kind} `) ? null : label;
}
