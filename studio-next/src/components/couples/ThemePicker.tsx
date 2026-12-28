"use client";

import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorEmpty } from "@/components/IndicatorEmptyData";
import { useThemes } from "@/hooks/useThemes";
import ThemeCard from "./ThemeCard";

type Props = { value: string; onChange: (id: string) => void };

export default function ThemePicker({ value, onChange }: Props) {
  const { data, isPending, isError, refetch } = useThemes();
  if (isPending)
    return (
      <div role="status" aria-label="Loading themes" className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(14rem,1fr))]">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-64 rounded-xl" />)}
      </div>
    );
  if (isError) return <IndicatorError message="The themes could not be loaded." onRetry={() => refetch()} />;
  if (!data.length) return <IndicatorEmpty message="No themes installed" />;
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(14rem,1fr))]"
    >
      {data.map((t) => <ThemeCard key={t.id} theme={t} selected={t.id === value} onSelect={onChange} />)}
    </div>
  );
}
