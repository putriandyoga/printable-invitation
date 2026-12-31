// The guide book (docs/guide) inside the app. /guide is the contents; /guide/<chapter> one chapter.
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import GuideMarkdown from "@/components/guide/GuideMarkdown";
import GuideNav from "@/components/guide/GuideNav";
import PageLayout from "@/components/PageLayout";
import { chapters } from "@/server/guide";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ slug: [] as string[] }, ...chapters().map((c) => ({ slug: [c.slug] }))];
}

export default async function GuidePage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  const all = chapters();

  if (!slug?.length) {
    return (
      <PageLayout title="Guide" subtitle="How to use the studio, from setting it up to printing.">
        <ol aria-label="Chapters" className="flex max-w-[70ch] flex-col divide-y divide-base-300 rounded-xl border border-base-300 bg-base-100">
          {all.map((c, i) => (
            <li key={c.slug}>
              <Link href={`/guide/${c.slug}`} className="flex gap-4 px-5 py-4 hover:bg-base-200">
                <span aria-hidden className="w-6 shrink-0 text-right tabular-nums text-base-content/50">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{c.title}</span>
                  <span className="block text-sm text-base-content/70">{c.summary}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </PageLayout>
    );
  }

  const index = slug.length === 1 ? all.findIndex((c) => c.slug === slug[0]) : -1;
  if (index < 0) notFound();
  const chapter = all[index];
  const previous = all[index - 1];
  const next = all[index + 1];

  return (
    <PageLayout title={chapter.title} subtitle={`Guide, chapter ${index + 1} of ${all.length}`} breadcrumb={[{ label: "Guide", path: "/guide" }, { label: chapter.title }]}>
      <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <GuideNav chapters={all.map(({ slug: s, title }) => ({ slug: s, title }))} current={chapter.slug} />
        <div className="min-w-0 max-w-[70ch]">
          <article className="text-base-content/90">
            <GuideMarkdown>{chapter.body}</GuideMarkdown>
          </article>
          <nav aria-label="Chapter pages" className="mt-10 flex flex-wrap justify-between gap-3 border-t border-base-300 pt-4">
            {previous ? (
              <Link href={`/guide/${previous.slug}`} className="btn btn-ghost btn-sm">
                <ArrowLeft aria-hidden className="size-4" /> {previous.title}
              </Link>
            ) : <span />}
            {next && (
              <Link href={`/guide/${next.slug}`} className="btn btn-outline btn-sm">
                Next chapter: {next.title} <ArrowRight aria-hidden className="size-4" />
              </Link>
            )}
          </nav>
        </div>
      </div>
    </PageLayout>
  );
}
