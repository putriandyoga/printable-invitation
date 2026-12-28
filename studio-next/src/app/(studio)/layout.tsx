import type { ReactNode } from "react";
import StudioShell from "@/layout/StudioShell";
import "../globals.css";

export default function Layout({ children }: { children: ReactNode }) {
  return <StudioShell>{children}</StudioShell>;
}
