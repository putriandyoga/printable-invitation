"use client";

import { FileX, type LucideIcon } from "lucide-react";
import { getColorScheme, type DaisyColor } from "@/utils/color";

type IndicatorEmptyProps = {
  message?: string;
  description?: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
  color?: DaisyColor;
};

export function IndicatorEmpty({
  message = "Nothing here yet",
  description,
  icon: Icon = FileX,
  actionLabel,
  onAction,
  color = "primary",
}: IndicatorEmptyProps) {
  const scheme = getColorScheme(color);
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-base-300 p-8 text-center sm:p-12">
      <Icon size={32} strokeWidth={1.5} className={scheme.iconColor} />
      <div className="space-y-2">
        <p className="text-base font-medium text-base-content">{message}</p>
        {description && <p className="text-body text-base-content/70">{description}</p>}
      </div>
      {onAction && actionLabel && (
        <button type="button" onClick={onAction} className={`btn btn-sm mt-2 ${scheme.buttonBg}`}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
