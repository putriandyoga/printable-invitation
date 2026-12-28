"use client";

import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import SideMenu from "@/components/SideMenu";

export default function StudioShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="drawer lg:drawer-open">
      <input id="studio-drawer" type="checkbox" className="drawer-toggle" />
      <div className="drawer-content flex min-h-screen min-w-0 flex-col">
        <div className="flex items-center gap-2 border-b border-base-300 bg-base-100 px-4 py-2 lg:hidden">
          <label htmlFor="studio-drawer" aria-label="Open menu" className="btn btn-ghost btn-sm btn-square">
            <Menu className="size-5" />
          </label>
          <span className="font-medium">Print studio</span>
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
      <div className="drawer-side z-40">
        <label htmlFor="studio-drawer" aria-label="Close menu" className="drawer-overlay"></label>
        <aside className="min-h-full w-60 border-r border-base-300 bg-base-100">
          <div className="px-6 pt-6 pb-2">
            <p className="heading-h4">Print studio</p>
            <p className="text-caption">Wedding stationery</p>
          </div>
          <SideMenu pathname={pathname} />
        </aside>
      </div>
    </div>
  );
}
