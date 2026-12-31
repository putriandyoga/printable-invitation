"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * A panel that scrolls on its own (the Pieces list on wide screens). While more is hidden below,
 * a fade and a "More below" button at its foot say so; the button scrolls down.
 */
export default function ScrollPanel({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const el = ref.current;
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 8);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    check();
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
    resize?.observe(el);
    if (el.firstElementChild) resize?.observe(el.firstElementChild);
    window.addEventListener("resize", check);
    return () => { resize?.disconnect(); window.removeEventListener("resize", check); };
  }, [check]);

  return (
    <aside ref={ref} onScroll={check} className={className}>
      {children}
      {more && (
        <div className="pointer-events-none sticky -bottom-5 -mx-5 -mb-5 flex justify-center bg-linear-to-t from-base-100 from-40% to-transparent pt-8 pb-3">
          <button
            type="button"
            className="btn btn-xs pointer-events-auto rounded-full border-base-300 bg-base-100 font-normal"
            onClick={() => ref.current?.scrollBy({ top: ref.current.clientHeight * 0.7, behavior: "smooth" })}
          >
            <ChevronDown aria-hidden className="size-3.5" />More below
          </button>
        </div>
      )}
    </aside>
  );
}
