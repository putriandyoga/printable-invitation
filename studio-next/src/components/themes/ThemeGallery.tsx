"use client";

import Link from "next/link";
import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorEmpty } from "@/components/IndicatorEmptyData";
import { useThemes } from "@/hooks/useThemes";
import type { PublicTheme } from "@/services/types/theme";
import ThemeSwatch from "./ThemeSwatch";

const GRID = "grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,17rem),1fr))]";
const PALETTE = [["paper", "Paper"], ["ink", "Ink"], ["accent", "Accent"], ["accent2", "Second accent"]] as const;

function Card({ theme }: { theme: PublicTheme }) {
  const palette = theme.tokens?.palette ?? {};
  const titleId = `theme-${theme.id}`;
  return (
    <article
      aria-labelledby={titleId}
      className="relative flex flex-col overflow-hidden rounded-xl border border-base-300 bg-base-100 transition-shadow hover:shadow-md"
    >
      <div className="aspect-3/2 w-full overflow-hidden bg-base-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={theme.preview} alt="" className="size-full object-cover" loading="lazy" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="heading-h4">
            {/* the title link covers the whole card */}
            <Link href={`/themes/${theme.id}`} className="after:absolute after:inset-0">{theme.name}</Link>
          </h2>
          <p className="text-sm text-base-content/70">{theme.description}</p>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          {PALETTE.map(([key, label]) => palette[key] && <ThemeSwatch key={key} color={palette[key]} label={label} />)}
          <span className="ml-auto text-xs text-base-content/70">{theme.pieces.length} pieces</span>
        </div>
        {theme.suggestsIslamic && <p className="text-xs text-base-content/70">Suggests Islamic wording</p>}
        <Link href={`/couples/new?theme=${theme.id}`} aria-describedby={titleId} className="btn btn-outline btn-sm relative z-10 border-base-300">
          Use this theme
        </Link>
      </div>
    </article>
  );
}

export default function ThemeGallery() {
  const { data, isPending, isError, refetch } = useThemes();
  if (isPending)
    return (
      <div role="status" aria-label="Loading themes" className={GRID}>
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-96 rounded-xl" />)}
      </div>
    );
  if (isError) return <IndicatorError message="The themes could not be loaded." onRetry={() => refetch()} />;
  if (!data.length) return <IndicatorEmpty message="No themes installed" />;
  return (
    <div className={GRID}>
      {data.map((t) => <Card key={t.id} theme={t} />)}
    </div>
  );
}
