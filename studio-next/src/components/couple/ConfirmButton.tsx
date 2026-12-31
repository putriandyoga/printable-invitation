"use client";

import { useState, type ReactNode } from "react";

type Props = {
  /** What the first button reads, and its accessible name. */
  label: string;
  /** A fuller accessible name, when several buttons on the page read the same. */
  ariaLabel?: string;
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  icon?: ReactNode;
  className?: string;
};

/** A destructive button that asks "are you sure" in place before it acts. */
export default function ConfirmButton({ label, ariaLabel, question, confirmLabel, onConfirm, icon, className = "btn btn-sm btn-ghost text-error" }: Props) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={className} aria-label={ariaLabel} onClick={() => setAsking(true)}>
        {icon}
        {label}
      </button>
    );
  }
  return (
    <span role="group" aria-label={question} className="flex flex-wrap items-center gap-2">
      <span className="text-sm">{question}</span>
      <button type="button" className="btn btn-sm btn-error" autoFocus onClick={() => { setAsking(false); onConfirm(); }}>{confirmLabel}</button>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setAsking(false)}>Keep</button>
    </span>
  );
}
