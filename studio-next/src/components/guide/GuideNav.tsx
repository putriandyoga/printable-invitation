"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

type Props = { chapters: { slug: string; title: string }[]; current: string };

/** The guide's table of contents: a list beside the text, a select on narrow screens. */
export default function GuideNav({ chapters, current }: Props) {
  const router = useRouter();
  return (
    <nav aria-label="Guide contents" className="min-w-0 lg:sticky lg:top-4 lg:self-start">
      <label className="flex flex-col gap-1.5 text-sm font-medium lg:hidden">
        Chapter
        <select className="select w-full" value={current} onChange={(e) => router.push(`/guide/${e.target.value}`)}>
          {chapters.map((c, i) => (
            <option key={c.slug} value={c.slug}>{`${i + 1}. ${c.title}`}</option>
          ))}
        </select>
      </label>
      <ol className="hidden flex-col gap-0.5 lg:flex">
        {chapters.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/guide/${c.slug}`}
              aria-current={c.slug === current ? "page" : undefined}
              className={`block rounded-md px-3 py-1.5 text-sm ${c.slug === current ? "bg-base-300/70 font-medium" : "text-base-content/80 hover:bg-base-300/40"}`}
            >
              {c.title}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
