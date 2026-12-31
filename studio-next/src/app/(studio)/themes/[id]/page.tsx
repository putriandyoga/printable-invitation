"use client";

import { useParams } from "next/navigation";
import ThemeDetail from "@/components/themes/ThemeDetail";

export default function ThemePage() {
  const { id } = useParams<{ id: string }>();
  return <ThemeDetail id={id} />;
}
