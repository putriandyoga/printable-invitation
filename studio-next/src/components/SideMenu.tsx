import { MENU } from "@/constants/menu";
import SidebarItem from "./SidebarItem";

export default function SideMenu({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Studio">
      <ul className="menu w-full gap-1.5 p-3">
        {MENU.map((item) => (
          <SidebarItem key={item.href} item={item} pathname={pathname} />
        ))}
      </ul>
    </nav>
  );
}
