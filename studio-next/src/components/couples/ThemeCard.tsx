"use client";

import { Check } from "lucide-react";
import type { PublicTheme } from "@/services/types/theme";

type Props = { theme: PublicTheme; selected: boolean; onSelect: (id: string) => void };

export default function ThemeCard({ theme, selected, onSelect }: Props) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={theme.name}
      onClick={() => onSelect(theme.id)}
      className={`group flex w-full flex-col overflow-hidden rounded-xl border bg-base-100 text-left transition-shadow focus-visible:outline-2 focus-visible:outline-primary ${
        selected ? "border-primary ring-2 ring-primary" : "border-base-300 hover:shadow-md"
      }`}
    >
      <div className="relative aspect-4/3 w-full overflow-hidden bg-base-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={theme.preview} alt="" className="size-full object-cover" loading="lazy" />
        {selected && (
          <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-primary text-primary-content">
            <Check className="size-4" />
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1 p-4">
        <span className="font-medium text-base-content">{theme.name}</span>
        <span className="line-clamp-2 text-sm text-base-content/70">{theme.description}</span>
        <span className="mt-1 text-xs text-base-content/70">{theme.pieces.length} pieces</span>
      </div>
    </button>
  );
}
