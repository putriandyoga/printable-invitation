import type { ReactNode } from "react";
import StudioShell from "@/layout/StudioShell";

export default function Layout({ children }: { children: ReactNode }) {
  return <StudioShell>{children}</StudioShell>;
}
