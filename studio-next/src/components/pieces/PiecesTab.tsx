"use client";

import Link from "next/link";
import { LayoutTemplate, PenLine } from "lucide-react";
import { useCouple } from "@/components/couple/CoupleProvider";
import { IndicatorEmpty } from "@/components/IndicatorEmptyData";
import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorLoading } from "@/components/IndicatorLoading";
import PiecePreview from "@/components/preview/PiecePreview";
import { useThemeFonts } from "@/components/preview/useThemeFonts";
import { kindLabel } from "@/constants/pieceKinds";
import { useProject } from "@/hooks/useProject";
import { useCoupleTab } from "@/stores/coupleTab";
import { getTheme } from "@/themes/registry";
import PieceList from "./PieceList";
import PieceOptions from "./PieceOptions";
import ScrollPanel from "./ScrollPanel";

const card = "rounded-xl border border-base-300 bg-base-100 p-4 sm:p-5";

/** The Pieces tab: the theme's pieces on the left; the open piece's live preview and its options on the right. */
export default function PiecesTab() {
  const { id } = useCouple();
  const { data: project, isPending, error, refetch } = useProject(id);
  const pieceId = useCoupleTab((s) => s.pieceId);
  const setPieceId = useCoupleTab((s) => s.setPieceId);
  const theme = project ? getTheme(project.themeId) : undefined;
  const fonts = useThemeFonts(theme?.fontsHref);

  if (isPending) return <IndicatorLoading text="Loading pieces" />;
  if (error || !project) return <IndicatorError message={error?.message} onRetry={() => void refetch()} />;
  if (!theme) return <IndicatorError message={`The theme ${project.themeId} isn't installed, so its pieces can't be shown.`} />;
  if (!theme.pieces.length) return <IndicatorEmpty icon={LayoutTemplate} message="This theme has no pieces yet" color="neutral" />;

  const piece = theme.pieces.find((p) => p.id === pieceId) ?? theme.pieces[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <ScrollPanel className={`${card} lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto`}>
        <PieceList theme={theme} project={project} selected={piece.id} onSelect={setPieceId} />
      </ScrollPanel>
      <div data-testid="piece-column" className="@container flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id="piece-title" className="text-lg font-medium">{piece.name}</h2>
          <span className="badge badge-sm badge-outline">{kindLabel(piece.kind)}</span>
          <span className="flex-1" />
          {(piece.textKeys?.length ?? 0) > 0 && (
            <Link href="?tab=texts" scroll={false} className="btn btn-sm btn-ghost">
              <PenLine className="size-4" /> Edit its wording
            </Link>
          )}
        </div>
        {/* The preview comes first, so choosing a piece shows it at once. Where the column has room
            for the options (19rem) and a preview of at least 28rem, the options sit beside it and
            the preview stays in view while they scroll; narrower, they stack, the preview full width. */}
        <div className="flex min-w-0 flex-col gap-6 @min-[49rem]:grid @min-[49rem]:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] @min-[49rem]:items-start">
          <section data-testid="piece-preview" aria-labelledby="piece-title" className={`${card} @min-[49rem]:sticky @min-[49rem]:top-4 @min-[49rem]:col-start-2 @min-[49rem]:row-start-1`}>
            <PiecePreview key={piece.id} piece={piece} project={project} theme={theme} fonts={fonts} />
          </section>
          <section aria-labelledby="options-title" className={`${card} @min-[49rem]:col-start-1 @min-[49rem]:row-start-1`}>
            <h3 id="options-title" className="mb-4 border-b border-base-300 pb-3 text-base font-medium">Options</h3>
            <PieceOptions piece={piece} project={project} theme={theme} />
          </section>
        </div>
      </div>
    </div>
  );
}
