"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import PageLayout from "@/components/PageLayout";
import NewCoupleWizard from "@/components/couples/NewCoupleWizard";

function Wizard() {
  const theme = useSearchParams().get("theme") ?? "";
  return <NewCoupleWizard initialTheme={theme} />;
}

export default function NewCouplePage() {
  return (
    <PageLayout
      title="New couple"
      subtitle="Pick a theme, add the basics, and the whole set is ready to fill in."
      breadcrumb={[{ label: "Couples", path: "/couples" }, { label: "New couple" }]}
    >
      <Suspense fallback={null}>
        <Wizard />
      </Suspense>
    </PageLayout>
  );
}
