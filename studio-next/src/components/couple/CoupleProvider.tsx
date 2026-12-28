"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useSaveProject } from "@/hooks/useSaveProject";

type Couple = ReturnType<typeof useSaveProject> & { id: string };
const CoupleContext = createContext<Couple | null>(null);

/** One autosave per couple page: the header, the tabs and the banner all share it. */
export function CoupleProvider({ id, children }: { id: string; children: ReactNode }) {
  const saver = useSaveProject(id);
  return <CoupleContext.Provider value={{ ...saver, id }}>{children}</CoupleContext.Provider>;
}

export function useCouple(): Couple {
  const ctx = useContext(CoupleContext);
  if (!ctx) throw new Error("useCouple must be used inside CoupleProvider");
  return ctx;
}
