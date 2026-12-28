"use client";

import { Loader2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { getButtonColorClass, type DaisyColor } from "@/utils/color";

type ActionButtonProps = {
  to?: string;
  href?: string;
  icon?: LucideIcon;
  iconPosition?: "left" | "right";
  label?: string;
  color?: DaisyColor;
  size?: number;
  tooltip?: string;
  loading?: boolean;
  className?: string;
  disabled?: boolean;
  onClick?: () => void | Promise<void>;
};

const ActionButton = ({
  to,
  href,
  icon: Icon,
  label,
  color = "primary",
  iconPosition = "left",
  size = 16,
  tooltip,
  loading = false,
  className = "",
  onClick,
  disabled = false,
}: ActionButtonProps) => {
  const classes = [
    "relative flex items-center justify-center gap-2 overflow-hidden",
    "min-w-0 cursor-pointer rounded-lg px-3 py-2 transition-colors duration-150 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
    getButtonColorClass(color),
    loading || disabled ? "pointer-events-none cursor-not-allowed opacity-50" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  // An icon-only button uses its tooltip as its name.
  const ariaLabel = label ? undefined : tooltip;
  const Leading = loading ? Loader2 : Icon;

  const content = (
    <span className="flex w-full min-w-0 items-center justify-center gap-2 text-sm font-medium">
      {Leading && iconPosition === "left" && <Leading size={size} className={`shrink-0 ${loading ? "animate-spin" : ""}`} />}
      {label && <span className="truncate">{label}</span>}
      {Icon && iconPosition === "right" && <Icon size={size} className="shrink-0" />}
    </span>
  );

  const wrap = (child: React.ReactNode) => (
    <div className={tooltip ? "tooltip tooltip-left" : ""} data-tip={tooltip}>
      {child}
    </div>
  );

  if (href) {
    return wrap(
      <a
        href={disabled ? undefined : href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        className={classes}
        onClick={disabled ? (e) => e.preventDefault() : onClick}
      >
        {content}
      </a>,
    );
  }

  if (to) {
    return wrap(
      <Link
        href={disabled ? "#" : to}
        aria-label={ariaLabel}
        className={classes}
        onClick={disabled ? (e) => e.preventDefault() : undefined}
      >
        {content}
      </Link>,
    );
  }

  return wrap(
    <button
      type="button"
      aria-label={ariaLabel}
      aria-busy={loading || undefined}
      onClick={onClick}
      disabled={loading || disabled}
      className={classes}
    >
      {content}
    </button>,
  );
};

export default ActionButton;
