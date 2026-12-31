"use client";

import { useId, type ChangeEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { DateField } from "./DateField";
import { SelectField } from "./SelectField";

type SelectOption = string | { label: string; value: string | number };

type FormInputProps = {
  label: string;
  value?: string | number | boolean;
  onChange?: (value: string | boolean) => void;
  required?: boolean;
  placeholder?: string;
  type?: "text" | "number" | "date" | "time" | "email" | "tel" | "textarea" | "select" | "checkbox" | "switch";
  options?: SelectOption[];
  min?: number | string;
  max?: number | string;
  disabled?: boolean;
  readOnly?: boolean;
  icon?: LucideIcon;
  className?: string;
  helpText?: string;
  rows?: number;
  showSearch?: boolean;
  emptyLabel?: string;
  error?: string;
  /** Dates only: names the calendar button "Open calendar for …" (see DateField). */
  calendarFor?: string;
};

export default function FormInput({
  label,
  value = "",
  onChange,
  required = false,
  placeholder = "",
  type = "text",
  options,
  min,
  max,
  disabled = false,
  readOnly = false,
  icon: Icon,
  className = "",
  helpText,
  rows = 4,
  showSearch = false,
  emptyLabel,
  error,
  calendarFor,
}: FormInputProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const describedBy = [error && errorId, helpText && helpId].filter(Boolean).join(" ") || undefined;
  const fieldProps = { id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy };

  const baseClasses =
    "w-full rounded-lg border px-4 py-2.5 text-body " +
    (error ? "border-error" : "border-base-300") +
    (readOnly
      ? " cursor-not-allowed bg-base-200"
      : " bg-base-100 placeholder:text-base-content/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary");

  const footer = (
    <>
      {helpText && (
        <p id={helpId} className="text-xs text-base-content/70">
          {helpText}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-error">
          {error}
        </p>
      )}
    </>
  );

  if (type === "switch") {
    const isOn = value === true || value === "1" || value === 1;
    return (
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        <button
          type="button"
          role="switch"
          aria-checked={isOn}
          aria-label={label}
          aria-describedby={describedBy}
          disabled={disabled}
          onClick={() => onChange?.(!isOn)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            isOn ? "bg-primary" : "bg-base-300"
          } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
        >
          <span
            className={`inline-block size-4 rounded-full bg-base-100 transition-transform ${
              isOn ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
        <span className="select-none text-body text-base-content">{label}</span>
        {helpText && (
          <p id={helpId} className="w-full text-xs text-base-content/70">
            {helpText}
          </p>
        )}
      </div>
    );
  }

  if (type === "checkbox") {
    return (
      <div className={className}>
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="checkbox checkbox-primary checkbox-sm"
            checked={!!value}
            onChange={(e) => onChange?.(e.target.checked)}
            required={required}
            disabled={disabled}
            aria-describedby={describedBy}
          />
          <span className="select-none text-body font-medium text-base-content">
            {label} {required && <span className="text-error">*</span>}
          </span>
        </label>
        {helpText && <p id={helpId} className="ml-8 mt-1 text-xs text-base-content/70">{helpText}</p>}
      </div>
    );
  }

  const normalized = (options ?? []).map((opt) =>
    typeof opt === "string" ? { label: opt, value: opt } : { label: opt.label, value: String(opt.value) },
  );

  return (
    <div className={`relative space-y-2 ${className}`}>
      <label id={labelId} htmlFor={id} className="block text-body font-medium text-base-content">
        {label} {required && <span className="text-error">*</span>}
      </label>

      {type === "select" ? (
        <SelectField
          id={id}
          labelId={labelId}
          options={normalized}
          value={String(value)}
          onChange={(v) => onChange?.(v)}
          placeholder={placeholder || "Choose one"}
          emptyLabel={emptyLabel}
          showSearch={showSearch}
          disabled={disabled}
          invalid={Boolean(error)}
          describedBy={describedBy}
          className={baseClasses}
        />
      ) : type === "textarea" ? (
        <textarea
          {...fieldProps}
          value={String(value)}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange?.(e.target.value)}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          rows={rows}
          className={`${baseClasses} resize-y`}
        />
      ) : type === "date" ? (
        <DateField
          id={id}
          label={label}
          calendarFor={calendarFor}
          value={String(value)}
          onChange={(v) => onChange?.(v)}
          min={min === undefined ? undefined : String(min)}
          max={max === undefined ? undefined : String(max)}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          className={baseClasses}
          inputProps={fieldProps}
          hasError={Boolean(error)}
        />
      ) : (
        <div className="relative">
          <input
            {...fieldProps}
            type={type}
            value={String(value)}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onChange?.(e.target.value)}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            readOnly={readOnly}
            min={min}
            max={max}
            className={Icon ? `pl-10 ${baseClasses}` : baseClasses}
          />
          {Icon && (
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base-content/70">
              <Icon className="size-4" />
            </span>
          )}
        </div>
      )}
      {footer}
    </div>
  );
}
