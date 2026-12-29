"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Mounts its children once it is scrolled near, and keeps them from then on. */
export default function LazyMount({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(() => typeof window !== "undefined" && typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (near || !ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setNear(true);
      },
      { rootMargin: "200px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);

  return <div ref={ref}>{near ? children : fallback ?? <div className="skeleton h-72 rounded-lg" />}</div>;
}
