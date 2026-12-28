import Link from "next/link";
import { isMenuPath, type MenuItem } from "@/constants/menu";

export default function SidebarItem({ item, pathname }: { item: MenuItem; pathname: string }) {
  const active = isMenuPath(item.href, pathname);
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors duration-150 ${
          active
            ? "bg-base-200 font-medium text-base-content shadow-[inset_2px_0_0_var(--color-accent)]"
            : "text-base-content/80 hover:bg-base-200"
        }`}
      >
        <Icon aria-hidden className="size-4 shrink-0" />
        <span className="text-sm">{item.label}</span>
      </Link>
    </li>
  );
}
