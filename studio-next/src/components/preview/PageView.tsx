"use client";

import { useLayoutEffect, useRef } from "react";

export type Zoom = "fit" | "actual";
export type DrawnPage = { node: HTMLElement; w: number; h: number; label?: string };

const MM_PX = 96 / 25.4;

/**
 * SVG ids (patterns, clip paths, gradients, symbols) are document wide, and a screen can show many
 * drawings at once (the Pieces tab's thumbnails beside its preview, the theme gallery). An SVG
 * page's drawing moves into its own shadow root, so each url(#id) finds its own drawing's id.
 * HTML pages already have one (renderPages). The print route shows one piece and is left as is.
 */
export function isolate(node: HTMLElement) {
  if (node.shadowRoot || ![...node.children].some((c) => c.localName === "svg")) return;
  node.attachShadow({ mode: "open" }).append(...node.childNodes);
}

// Puts the drawn page into el, sized for the zoom; returns the clean-up.
function mountPage(el: HTMLElement, { node, w, h }: DrawnPage, zoom: Zoom) {
  isolate(node);
  // an SVG page is the node's own child, or its shadow root's (where ":scope >" matches nothing)
  const svg = [...(node.shadowRoot ?? node).children].find((c) => c.localName === "svg");
  const box = node.shadowRoot?.querySelector<HTMLElement>(".page-box") ?? null;
  Object.assign(node.style, {
    background: "#fff",
    overflow: "hidden",
    flex: "none",
    boxShadow: "0 1px 2px rgb(43 42 40 / 0.18), 0 6px 18px rgb(43 42 40 / 0.12)",
  });
  if (zoom === "actual") {
    Object.assign(node.style, { width: `${w}mm`, height: `${h}mm`, maxWidth: "", aspectRatio: "" });
    svg?.setAttribute("width", `${w}mm`);
    svg?.setAttribute("height", `${h}mm`);
    if (box) box.style.transform = "";
  } else {
    Object.assign(node.style, { width: "100%", height: "auto", maxWidth: `${w}mm`, aspectRatio: `${w} / ${h}` });
    svg?.setAttribute("width", "100%");
    svg?.setAttribute("height", "100%");
  }
  if (svg instanceof SVGElement) svg.style.display = "block";
  el.appendChild(node);

  let observer: ResizeObserver | null = null;
  if (box && zoom === "fit" && typeof ResizeObserver !== "undefined") {
    const scale = (width: number) => {
      box.style.transform = `scale(${width / (w * MM_PX)})`;
    };
    scale(node.getBoundingClientRect().width);
    observer = new ResizeObserver((entries) => {
      for (const e of entries) scale(e.contentRect.width);
    });
    observer.observe(node);
  }
  return () => {
    observer?.disconnect();
    if (node.parentNode === el) el.removeChild(node);
  };
}

/**
 * Shows one page that renderPages drew. "fit" scales it to the width it is given (never past its
 * real size); "actual" shows it at 100 %. HTML pages are laid out at their real size inside their
 * shadow root, so their .page-box is scaled to the page's width (ResizeObserver, as the old
 * studio's output.js fit did); SVG pages scale by themselves.
 */
export default function PageView({ page, zoom, label }: { page: DrawnPage; zoom: Zoom; label?: string }) {
  const host = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (host.current) return mountPage(host.current, page, zoom);
  }, [page, zoom]);

  return (
    <div
      ref={host}
      role="img"
      aria-label={label}
      className={zoom === "fit" ? "flex w-full justify-center" : "flex w-max"}
    />
  );
}
