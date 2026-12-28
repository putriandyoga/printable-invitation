import type { Metadata } from "next";
import PrintView from "@/components/print/PrintView";
import { getStore } from "@/server/projects";
import type { Project } from "@/themes/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Print view" };

type Props = {
  params: Promise<{ id: string; piece: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// The bare page the export prints: one piece of one couple, no studio chrome.
// ?paper=<id> picks the paper (pieces that size their own page ignore it); ?bleed=1 adds the
// studio's 3 mm bleed and crop marks to pieces that take it.
export default async function PrintPage({ params, searchParams }: Props) {
  const { id, piece } = await params;
  const q = await searchParams;
  let project: Project | null = null;
  let error: string | null = null;
  try {
    project = await getStore().get(id);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  return <PrintView project={project} error={error} pieceId={piece} paperId={one(q.paper)} bleed={one(q.bleed) === "1"} />;
}
