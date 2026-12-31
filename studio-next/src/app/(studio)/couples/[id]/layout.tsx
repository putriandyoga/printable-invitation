"use client";

import { use, type ReactNode } from "react";
import PageLayout from "@/components/PageLayout";
import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorLoading } from "@/components/IndicatorLoading";
import ConflictBanner from "@/components/couple/ConflictBanner";
import RestoreBanner, { RestoredNote } from "@/components/couple/RestoreBanner";
import { CoupleProvider, useCouple } from "@/components/couple/CoupleProvider";
import ChangeThemeButton from "@/components/couple/ChangeThemeButton";
import DataMenu from "@/components/couple/DataMenu";
import SaveStatus from "@/components/couple/SaveStatus";
import { useProject } from "@/hooks/useProject";
import { useThemes } from "@/hooks/useThemes";
import { isUnrenamedCopy } from "@/utils/copy";

function Header({ children }: { children: ReactNode }) {
  const { id, status, error, reload, retry, draft, restoreDraft, discardDraft, restored, dismissRestored } = useCouple();
  const project = useProject(id);
  const themes = useThemes();

  if (project.isPending) return <IndicatorLoading text="Loading couple" />;
  if (project.error || !project.data) {
    return <IndicatorError message={project.error?.message ?? "This couple could not be loaded."} onRetry={() => void project.refetch()} />;
  }

  const p = project.data;
  const theme = themes.data?.find((t) => t.id === p.themeId);
  const names = [p.couple?.bride?.short, p.couple?.groom?.short].filter(Boolean).join(" & ") || "Untitled couple";
  const copy = isUnrenamedCopy(p);

  return (
    <PageLayout
      title={copy ? `${names} (copy)` : names}
      subtitle={copy ? `Theme: ${theme?.name ?? p.themeId}. A copy: change the short names in Details.` : `Theme: ${theme?.name ?? p.themeId}`}
      breadcrumb={[{ label: "Couples", path: "/couples" }, { label: names }]}
      actions={<><SaveStatus status={status} error={error} onRetry={retry} /><ChangeThemeButton /><DataMenu /></>}
    >
      <div className="flex flex-col gap-6">
        {status === "conflict" && <ConflictBanner onReload={reload} />}
        {draft && status !== "conflict" && <RestoreBanner draft={draft} onRestore={restoreDraft} onDiscard={discardDraft} />}
        {restored && <RestoredNote result={restored} onClose={dismissRestored} />}
        {children}
      </div>
    </PageLayout>
  );
}

export default function CoupleLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <CoupleProvider id={id}>
      <Header>{children}</Header>
    </CoupleProvider>
  );
}
