"use client";

import { ArrowLeft, Loader2, Save } from "lucide-react";
import Link from "next/link";

interface FormActionsProps {
  onSubmit: () => void;
  saving: boolean;
  /** Where "Back" goes. Nothing is lost: the form saves as you type. */
  backTo: string;
  backLabel?: string;
  saveLabel?: string;
  disabled?: boolean;
  className?: string;
}

/** The form's footer: leave, or save right now instead of waiting for autosave. */
export default function FormActions({ onSubmit, saving, backTo, backLabel = "Back to couples", saveLabel = "Save now", disabled = false, className = "" }: FormActionsProps) {
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <Link
        href={backTo}
        className="flex items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-5 py-2.5 text-sm font-medium transition-colors hover:bg-base-200 pointer-coarse:min-h-11"
      >
        <ArrowLeft size={16} />
        {backLabel}
      </Link>
      <button
        type="button"
        onClick={onSubmit}
        disabled={saving || disabled}
        className="flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-content transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 pointer-coarse:min-h-11"
      >
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
        {saveLabel}
      </button>
    </div>
  );
}
