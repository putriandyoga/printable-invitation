"use client";

import { CircleCheck, CircleX, FolderOpen, Info } from "lucide-react";
import PageLayout from "@/components/PageLayout";
import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorLoading } from "@/components/IndicatorLoading";
import { useSettings } from "@/hooks/useExports";

const card = "rounded-xl border border-base-300 bg-base-100 p-4 sm:p-5";

const GS_DOWNLOAD = "https://ghostscript.com/releases/gsdnld.html";

export default function SettingsPage() {
  const { data, isPending, error, refetch } = useSettings();

  return (
    <PageLayout title="Settings" subtitle="Where the studio keeps its files and the tools it uses.">
      {isPending ? (
        <IndicatorLoading text="Loading settings" />
      ) : error || !data ? (
        <IndicatorError message={error?.message} onRetry={() => void refetch()} />
      ) : (
        <div className="grid max-w-3xl gap-6">
          <section aria-labelledby="data-title" className={card}>
            <h2 id="data-title" className="mb-1 flex items-center gap-2 text-base font-medium">
              <FolderOpen aria-hidden className="size-5 text-base-content/60" /> Data folder
            </h2>
            <p className="mb-3 text-sm text-base-content/70">Every couple is a folder here: project.json, a backup, the photos and the exported PDFs. Back this folder up.</p>
            <p className="break-all rounded-md border border-base-300 bg-base-200 px-3 py-2 font-mono text-sm" aria-label="Data folder path">{data.dataDir}</p>
            <p className="mt-2 text-xs text-base-content/70">To use another folder, set DATA_DIR before starting the studio (see the guide).</p>
          </section>

          <section aria-labelledby="gs-title" className={card}>
            <h2 id="gs-title" className="mb-1 text-base font-medium">Ghostscript (CMYK export)</h2>
            {data.ghostscript.found ? (
              <>
                <p className="flex items-center gap-2 text-sm">
                  <CircleCheck aria-hidden className="size-4 text-success" /> Installed. The Export tab can make CMYK copies.
                </p>
                <p className="mt-2 break-all rounded-md border border-base-300 bg-base-200 px-3 py-2 font-mono text-sm" aria-label="Ghostscript path">{data.ghostscript.path}</p>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm">
                  <CircleX aria-hidden className="size-4 text-error" /> Not found. PDFs still export in RGB; CMYK copies need Ghostscript.
                </p>
                <p className="mt-2 text-sm text-base-content/70">
                  Install it from{" "}
                  <a className="link" href={GS_DOWNLOAD} target="_blank" rel="noreferrer">ghostscript.com</a>{" "}
                  (on Windows, the 64-bit installer), then restart the studio.
                </p>
              </>
            )}
          </section>

          <section aria-labelledby="about-title" className={card}>
            <h2 id="about-title" className="mb-1 flex items-center gap-2 text-base font-medium">
              <Info aria-hidden className="size-5 text-base-content/60" /> About
            </h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-base-content/70">Version</dt>
              <dd>{data.version}</dd>
              <dt className="text-base-content/70">Open folder</dt>
              <dd>
                {data.canOpenFolder
                  ? "Works here: on the Export tab, it shows a PDF in its folder."
                  : "Not here: the studio runs on another computer. Download the PDFs instead."}
              </dd>
            </dl>
          </section>
        </div>
      )}
    </PageLayout>
  );
}
