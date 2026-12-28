"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";

interface TabsProps {
  /** Name of the tab group for screen readers */
  label: string;
  tabs: { key: string; label: string; content: ReactNode }[];
}

/** The open tab is kept in the URL as ?tab=. Only its content is rendered. */
export function Tabs({ label, tabs }: TabsProps) {
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get("tab");
  const openIndex = Math.max(tabs.findIndex((tab) => tab.key === requested), 0);
  const current = tabs[openIndex];

  const open = (index: number) => {
    const next = new URLSearchParams(params.toString());
    if (index === 0) next.delete("tab");
    else next.set("tab", tabs[index].key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const last = tabs.length - 1;
    const next = {
      ArrowRight: openIndex === last ? 0 : openIndex + 1,
      ArrowLeft: openIndex === 0 ? last : openIndex - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    open(next);
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next].focus();
  };

  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [openIndex]);

  if (!current) return null;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onKeyDown={handleKeyDown}
        className="flex shrink-0 overflow-x-auto border-b border-base-300"
      >
        {tabs.map((tab, index) => {
          const isOpen = index === openIndex;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`${id}-tab-${tab.key}`}
              aria-selected={isOpen}
              aria-controls={isOpen ? `${id}-panel` : undefined}
              tabIndex={isOpen ? 0 : -1}
              onClick={() => open(index)}
              className={`shrink-0 cursor-pointer border-b-2 px-3 py-2.5 text-body transition-colors pointer-coarse:min-h-11 sm:px-4 ${
                isOpen
                  ? "border-accent font-medium text-base-content"
                  : "border-transparent text-base-content/70 hover:text-base-content"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${current.key}`}>
        {current.content}
      </div>
    </div>
  );
}
