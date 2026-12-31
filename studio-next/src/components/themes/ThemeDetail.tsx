"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Palette } from "lucide-react";
import PageLayout from "@/components/PageLayout";
import { IndicatorEmpty } from "@/components/IndicatorEmptyData";
import PiecePreview, { PreviewSkeleton } from "@/components/preview/PiecePreview";
import { useThemeFonts } from "@/components/preview/useThemeFonts";
import { kindBadge } from "@/constants/pieceKinds";
import { sampleProject } from "@/engine/fixtures.js";
import { getTheme } from "@/themes/registry";
import type { PieceModule, Project, ThemeEntry } from "@/themes/types";
import LazyMount from "./LazyMount";
import ThemeSwatch from "./ThemeSwatch";

const hasStockOption = (piece: PieceModule) => piece.options.some((o) => o.key === "stock");

function PieceCard({ theme, piece, sample, stock }: { theme: ThemeEntry; piece: PieceModule; sample: Project; stock: string }) {
  const fonts = useThemeFonts(theme.fontsHref);
  const chooses = hasStockOption(piece);
  const project = useMemo<Project>(
    () => (chooses ? { ...sample, pieces: { [piece.id]: { inOrder: false, options: { stock } } } } : sample),
    [sample, piece, stock, chooses],
  );
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-1">
        <h2 className="heading-h4">{piece.name}</h2>
        {kindBadge(piece) && <span className="text-xs text-base-content/70">{kindBadge(piece)}</span>}
      </div>
      <LazyMount fallback={<PreviewSkeleton piece={piece} project={project} />}>
        <PiecePreview project={project} theme={theme} piece={piece} fonts={fonts} bare />
      </LazyMount>
      {!chooses && stock !== theme.stocks[0]?.id && (
        <p className="px-1 text-xs text-base-content/70">This piece keeps its own card colours.</p>
      )}
    </li>
  );
}

function Pieces({ theme }: { theme: ThemeEntry }) {
  const [stock, setStock] = useState(theme.stocks[0]?.id ?? "");
  // Made in the browser and never saved.
  const sample = useMemo<Project>(() => ({ ...sampleProject(), themeId: theme.id }), [theme]);

  return (
    <PageLayout
      title={theme.name}
      subtitle={theme.description}
      breadcrumb={[{ label: "Themes", path: "/themes" }, { label: theme.name }]}
      actions={<Link href={`/couples/new?theme=${theme.id}`} className="btn btn-primary btn-sm">Use this theme</Link>}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {theme.stocks.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span id="stock-label" className="text-sm font-medium">Card stock</span>
              <div role="radiogroup" aria-labelledby="stock-label" className="flex flex-wrap gap-2">
                {theme.stocks.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={s.id === stock}
                    onClick={() => setStock(s.id)}
                    className={`btn btn-sm gap-2 bg-base-100 font-normal ${s.id === stock ? "border-primary ring-1 ring-primary" : "border-base-300"}`}
                  >
                    <ThemeSwatch color={s.color} />
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="text-xs text-base-content/70">
            {theme.pieces.length} pieces, shown with a sample couple, Putri and Yoga. Nothing is saved.
          </p>
        </div>
        <ul className="grid items-start gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,20rem),1fr))]">
          {theme.pieces.map((piece) => (
            <PieceCard key={piece.id} theme={theme} piece={piece} sample={sample} stock={stock} />
          ))}
        </ul>
      </div>
    </PageLayout>
  );
}

export default function ThemeDetail({ id }: { id: string }) {
  const router = useRouter();
  const theme = getTheme(id);
  if (!theme)
    return (
      <PageLayout title="Themes" breadcrumb={[{ label: "Themes", path: "/themes" }, { label: "Not found" }]}>
        <IndicatorEmpty
          icon={Palette}
          message="Theme not found"
          description="There is no theme by that name. It may have been renamed."
          actionLabel="Back to themes"
          onAction={() => router.push("/themes")}
        />
      </PageLayout>
    );
  return <Pieces key={theme.id} theme={theme} />;
}
