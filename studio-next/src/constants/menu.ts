import { BookOpen, Heart, Palette, Settings, type LucideIcon } from "lucide-react";

export interface MenuItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const MENU: MenuItem[] = [
  { label: "Couples", href: "/couples", icon: Heart },
  { label: "Themes", href: "/themes", icon: Palette },
  { label: "Guide", href: "/guide", icon: BookOpen },
  { label: "Settings", href: "/settings", icon: Settings },
];

/** True when the pathname is the menu page or one of its sub pages. */
export const isMenuPath = (href: string, pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);
