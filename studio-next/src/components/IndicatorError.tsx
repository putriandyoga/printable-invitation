"use client";

import { AlertCircle, RefreshCw } from "lucide-react";

type IndicatorErrorProps = { message?: string; onRetry?: () => void };

export function IndicatorError({ message = "The data could not be loaded.", onRetry }: IndicatorErrorProps) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-base-300 p-8 text-center sm:p-12">
      <AlertCircle size={32} strokeWidth={1.5} className="text-error" />
      <div className="space-y-2">
        <p className="text-base font-medium text-base-content">Something went wrong</p>
        <p className="text-body text-base-content/70">{message}</p>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="btn btn-outline btn-sm mt-2 flex items-center gap-2 border-base-300">
          <RefreshCw className="size-4" />
          <span>Try again</span>
        </button>
      )}
    </div>
  );
}
