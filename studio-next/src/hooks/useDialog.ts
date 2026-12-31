import { useEffect, useRef, useState, type RefObject } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

const focusables = (box: HTMLElement) =>
  [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.tabIndex >= 0 && !el.closest("[hidden],[inert]"));

/**
 * Keeps the keyboard in an open dialog: Tab and Shift+Tab go round its buttons and fields, and
 * Escape closes it wherever the focus is. Focus moves into the dialog when it opens (to the
 * element with autoFocus, else the first one) and back when it closes: to returnTo, else to where
 * it was. Pass returnTo when what opened the dialog goes away or is disabled as it opens (a menu
 * item, a busy button). Give the returned ref to the dialog's box.
 */
export function useDialog<T extends HTMLElement = HTMLDivElement>(onClose: () => void, returnTo?: RefObject<HTMLElement | null>) {
  const box = useRef<T>(null);
  const close = useRef(onClose);
  // read while rendering: autoFocus has moved the focus into the dialog before any effect runs
  const [opener] = useState(() => (typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null));
  const back = useRef(returnTo);
  useEffect(() => {
    close.current = onClose;
    back.current = returnTo;
  }, [onClose, returnTo]);

  useEffect(() => {
    const el = box.current;
    if (el && !el.contains(document.activeElement)) focusables(el)[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close.current();
        return;
      }
      if (e.key !== "Tab" || !box.current) return;
      const list = focusables(box.current);
      if (!list.length) {
        e.preventDefault();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const inside = box.current.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      // only once the dialog is gone (React's development re-run keeps it on the page)
      if (el?.isConnected) return;
      const target = back.current?.current ?? opener;
      if (target?.isConnected) target.focus();
    };
  }, [opener]);

  return box;
}
