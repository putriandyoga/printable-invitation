import { create } from "zustand";

export const COUPLE_TABS = ["details", "photos", "pieces", "texts", "export"] as const;
export type CoupleTab = (typeof COUPLE_TABS)[number];

type CoupleTabState = {
  /** The open tab, mirrored from ?tab= by the couple page. */
  tab: CoupleTab;
  /** The piece open in the Pieces and Texts tabs. */
  pieceId: string | null;
  setTab: (tab: CoupleTab) => void;
  setPieceId: (id: string | null) => void;
};

export const useCoupleTab = create<CoupleTabState>((set) => ({
  tab: "details",
  pieceId: null,
  setTab: (tab) => set({ tab }),
  setPieceId: (pieceId) => set({ pieceId }),
}));

export const isCoupleTab = (value: string | null): value is CoupleTab => COUPLE_TABS.includes(value as CoupleTab);
