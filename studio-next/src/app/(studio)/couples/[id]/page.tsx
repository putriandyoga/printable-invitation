"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Tabs } from "@/components/Tabs";
import DetailsForm from "@/components/couple/DetailsForm";
import PhotoGrid from "@/components/couple/PhotoGrid";
import TabPlaceholder from "@/components/couple/TabPlaceholder";
import PiecesTab from "@/components/pieces/PiecesTab";
import TextsTab from "@/components/texts/TextsTab";
import { isCoupleTab, useCoupleTab } from "@/stores/coupleTab";

function CoupleTabs() {
  const requested = useSearchParams().get("tab");
  const setTab = useCoupleTab((s) => s.setTab);
  useEffect(() => setTab(isCoupleTab(requested) ? requested : "details"), [requested, setTab]);

  return (
    <Tabs
      label="Couple sections"
      tabs={[
        { key: "details", label: "Details", content: <DetailsForm /> },
        { key: "photos", label: "Photos", content: <PhotoGrid /> },
        { key: "pieces", label: "Pieces", content: <PiecesTab /> },
        { key: "texts", label: "Texts", content: <TextsTab /> },
        { key: "export", label: "Export", content: <TabPlaceholder title="Export is on its way" description="Check before printing, then download the PDFs here." /> },
      ]}
    />
  );
}

export default function CouplePage() {
  return (
    <Suspense fallback={null}>
      <CoupleTabs />
    </Suspense>
  );
}
