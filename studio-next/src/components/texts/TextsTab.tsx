"use client";

import { useId } from "react";
import { LayoutTemplate } from "lucide-react";
import { useCouple } from "@/components/couple/CoupleProvider";
import { IndicatorEmpty } from "@/components/IndicatorEmptyData";
import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorLoading } from "@/components/IndicatorLoading";
import PiecePreview from "@/components/preview/PiecePreview";
import { useThemeFonts } from "@/components/preview/useThemeFonts";
import { useProject } from "@/hooks/useProject";
import { useCoupleTab } from "@/stores/coupleTab";
import { getTheme } from "@/themes/registry";
import TextsEditor from "./TextsEditor";

const card = "rounded-xl border border-base-300 bg-base-100 p-4 sm:p-5";

/** The Texts tab: pick a piece, change its wording, and watch the preview beside it. */
export default function TextsTab() {
  const selectId = useId();
  const { id } = useCouple();
  const { data: project, isPending, error, refetch } = useProject(id);
  const pieceId = useCoupleTab((s) => s.pieceId);
  const setPieceId = useCoupleTab((s) => s.setPieceId);
  const theme = project ? getTheme(project.themeId) : undefined;
  const fonts = useThemeFonts(theme?.fontsHref);

  if (isPending) return <IndicatorLoading text="Loading texts" />;
  if (error || !project) return <IndicatorError message={error?.message} onRetry={() => void refetch()} />;
  if (!theme) return <IndicatorError message={`The theme ${project.themeId} isn't installed, so its wording can't be shown.`} />;
  if (!theme.pieces.length) return <IndicatorEmpty icon={LayoutTemplate} message="This theme has no pieces yet" color="neutral" />;

  const piece = theme.pieces.find((p) => p.id === pieceId) ?? theme.pieces[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className={`${card} flex min-w-0 flex-col gap-4`}>
        <div className="flex flex-wrap items-center gap-3 border-b border-base-300 pb-3">
          <label htmlFor={selectId} className="text-base font-medium">Wording of</label>
          <select id={selectId} className="select select-sm w-auto min-w-56" value={piece.id} onChange={(e) => setPieceId(e.target.value)}>
            {theme.pieces.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <TextsEditor key={`${piece.id}:${project.lang}`} piece={piece} project={project} theme={theme} />
      </section>
      <section className={`${card} min-w-0 lg:sticky lg:top-4 lg:self-start`}>
        <PiecePreview key={piece.id} piece={piece} project={project} theme={theme} fonts={fonts} compact />
      </section>
    </div>
  );
}
