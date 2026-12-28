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
