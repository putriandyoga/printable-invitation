"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Search, Users, TriangleAlert } from "lucide-react";
import PageLayout from "@/components/PageLayout";
import { IndicatorEmpty } from "@/components/IndicatorEmptyData";
import { IndicatorError } from "@/components/IndicatorError";
import ImportButton from "@/components/couples/ImportButton";
import CoupleCard from "@/components/couples/CoupleCard";
import { useProjectActions, useProjects } from "@/hooks/useProjects";
import { useThemes } from "@/hooks/useThemes";
import { useThemeFonts } from "@/hooks/useThemeFonts";
import type { BrokenProject, ProjectSummary } from "@/services/types/project";

const isBroken = (p: ProjectSummary | BrokenProject): p is BrokenProject => "error" in p;
const GRID = "grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(16rem,1fr))]";

export default function CouplesPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [actionError, setActionError] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const projects = useProjects({ archived: showArchived });
  const themes = useThemes();
  const { duplicate, archive, restore } = useProjectActions();
  useThemeFonts(themes.data?.map((t) => t.fontsHref) ?? []);

  const { couples, broken } = useMemo(() => {
    const all = (projects.data ?? []) as (ProjectSummary | BrokenProject)[];
    return { couples: all.filter((p): p is ProjectSummary => !isBroken(p)), broken: all.filter(isBroken) };
  }, [projects.data]);
  const q = query.trim().toLowerCase();
  const shown = q ? couples.filter((c) => `${c.bride} ${c.groom}`.toLowerCase().includes(q)) : couples;
  const newButton = (
    <Link href="/couples/new" className="btn btn-primary gap-2">
      <Plus className="size-4" /> New couple
    </Link>
  );

  const run = async (fn: () => Promise<unknown>) => {
    setActionError("");
    try { await fn(); } catch (e) { setActionError((e as Error).message || "That did not work."); }
  };

  return (
    <PageLayout title="Couples" subtitle="Every couple you have set up. Open one to fill in its details and make its PDFs." actions={<><ImportButton />{couples.length > 0 && newButton}</>}>
      {projects.isPending ? (
        <div role="status" aria-label="Loading couples" className={GRID}>
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-64 rounded-xl" />)}
        </div>
      ) : projects.isError ? (
        <IndicatorError message="Your couples could not be loaded." onRetry={() => projects.refetch()} />
      ) : couples.length === 0 && broken.length === 0 ? (
        <IndicatorEmpty
          icon={Users}
          message="No couples yet"
          description="Start with a theme, then add the couple's details once and use them on every piece."
          actionLabel="New couple"
          onAction={() => router.push("/couples/new")}
        />
      ) : (
        <div className="flex flex-col gap-5">
          {actionError && <p role="alert" className="text-sm text-error">{actionError}</p>}
          <div className="flex flex-wrap items-center gap-4">
          <label className="relative block w-full max-w-sm">
            <span className="sr-only">Search couples</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-base-content/70" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name"
              aria-label="Search couples"
              className="w-full rounded-lg border border-base-300 bg-base-100 py-2.5 pl-10 pr-4 text-body focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-body">
            <input type="checkbox" className="checkbox checkbox-sm" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Show archived
          </label>
          </div>
          {shown.length === 0 ? (
            <IndicatorEmpty icon={Search} message="No couples match" description={`Nothing found for "${query.trim()}".`} actionLabel="Clear search" onAction={() => setQuery("")} />
          ) : (
            <div className={GRID}>
              {shown.map((c) => (
                <CoupleCard
                  key={c.id}
                  couple={c}
                  theme={themes.data?.find((t) => t.id === c.themeId)}
                  busy={duplicate.isPending}
                  onDuplicate={(id) => run(async () => { const p = await duplicate.mutateAsync({ id }); router.push(`/couples/${p.id}`); })}
                  onArchive={(id) => run(() => archive.mutateAsync(id))}
                  onRestore={(id) => run(() => restore.mutateAsync(id))}
                />
              ))}
            </div>
          )}
          {broken.length > 0 && (
            <div role="alert" className="flex flex-col gap-1 rounded-lg border border-warning/50 p-4 text-sm">
              <p className="flex items-center gap-2 font-medium"><TriangleAlert className="size-4" /> {broken.length} couple{broken.length > 1 ? "s" : ""} could not be read</p>
              <ul className="text-base-content/70">
                {broken.map((b) => <li key={b.id}>{b.id}: {b.error}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </PageLayout>
  );
}
