// A guide chapter's Markdown. react-markdown builds React elements and never passes raw HTML through.
import type { ReactNode } from "react";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const textOf = (node: ReactNode): string =>
  typeof node === "string" || typeof node === "number" ? String(node) : Array.isArray(node) ? node.map(textOf).join("") : "";

/** A heading's anchor, the way GitHub makes it, so the same links work there and in the app. */
export const anchorOf = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s/g, "-");

function heading(Tag: "h2" | "h3", className: string) {
  return function Heading({ children }: { children?: ReactNode }) {
    const id = anchorOf(textOf(children));
    return (
      <Tag id={id} className={`group scroll-mt-4 ${className}`}>
        {children}
        <a href={`#${id}`} aria-label={`Link to ${textOf(children)}`} className="ml-2 text-base-content/40 opacity-0 group-hover:opacity-100 focus-visible:opacity-100">#</a>
      </Tag>
    );
  };
}

const components: Components = {
  h2: heading("h2", "heading-h3 mt-8 mb-3 first:mt-0"),
  h3: heading("h3", "heading-h4 mt-6 mb-2"),
  p: ({ children }) => <p className="my-3 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="my-3 flex list-disc flex-col gap-1.5 pl-6">{children}</ul>,
  ol: ({ children, start }) => <ol start={start} className="my-3 flex list-decimal flex-col gap-1.5 pl-6">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  code: ({ children }) => <code className="rounded bg-base-300/60 px-1 py-0.5 font-mono text-[0.85em] break-words">{children}</code>,
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-lg border border-base-300 bg-base-100">
      <table className="table table-sm">{children}</table>
    </div>
  ),
  // "07-printing.md#bleed" is a chapter; "img/x.png" is a screenshot.
  a: ({ href = "", children }) => {
    const chapter = /^(\d\d-[a-z0-9-]+)\.md(#.*)?$/.exec(href);
    return chapter
      ? <Link href={`/guide/${chapter[1]}${chapter[2] ?? ""}`} className="link">{children}</Link>
      : <a href={href} className="link">{children}</a>;
  },
  img: ({ src, alt }) => {
    const url = typeof src === "string" && src.startsWith("img/") ? `/guide/${src}` : src;
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={alt ?? ""} width={1440} height={900} loading="lazy" className="my-5 h-auto w-full rounded-lg border border-base-300" />;
  },
};

export default function GuideMarkdown({ children }: { children: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{children}</ReactMarkdown>;
}
