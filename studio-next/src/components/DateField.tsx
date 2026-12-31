"use client";

import { CalendarDays } from "lucide-react";
import { useRef, useState, type InputHTMLAttributes } from "react";
import { formatDate } from "@/utils/date";
import { completeDate, parseDateText, toDateText } from "@/utils/dateInput";

interface DateFieldProps {
  id: string;
  label: string;
  /** What the calendar button is for, when the label alone is the same for several fields:
   *  "Akad nikah" makes "Open calendar for Akad nikah". Defaults to the label. */
  calendarFor?: string;
  /** YYYY-MM-DD */
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className: string;
  inputProps: InputHTMLAttributes<HTMLInputElement>;
  /** A message from the form outranks this field's own */
  hasError: boolean;
}

/**
 * The browser's own date input follows the browser language and may put the month
 * first. Here the day is always first; the calendar is still the browser's.
 */
export function DateField({ id, label, calendarFor, value, onChange, min, max, required, disabled, readOnly, className, inputProps, hasError }: DateFieldProps) {
  const [text, setText] = useState(toDateText(value));
  const [lastValue, setLastValue] = useState(value);
  const [isTyped, setTyped] = useState(false);
  const [isLeft, setLeft] = useState(false);
  const calendar = useRef<HTMLInputElement>(null);

  // The value was replaced from outside, for example after a reload.
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== parseDateText(text)) {
      setText(toDateText(value));
      setTyped(false);
    }
  }

  const getProblem = () => {
    if (!isTyped || !text) return;
    const date = parseDateText(text);
    if (!date) return `Write the day, month, then year. Example: 24/12/2026.${value ? ` Until then ${formatDate(value)} is kept.` : ""}`;
    if (min && date < min) return `Earliest is ${formatDate(min)}.`;
    if (max && date > max) return `Latest is ${formatDate(max)}.`;
  };
  const problem = getProblem();
  const shown = isLeft && !hasError ? problem : undefined;

  const change = (next: string) => {
    setText(next);
    setTyped(true);
    const date = parseDateText(next);
    // A half-typed date keeps the last full one; only an empty box saves no date.
    if (date ? date !== value : !next && value) onChange(date);
  };

  const openCalendar = () => {
    try {
      calendar.current?.showPicker();
    } catch {
      // Older browsers cannot open it; the date can still be typed.
      document.getElementById(id)?.focus();
    }
  };

  return (
    <>
      <div className="relative">
        <input
          {...inputProps}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/yyyy"
          value={text}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={hasError || shown ? true : undefined}
          aria-describedby={[inputProps["aria-describedby"], shown && `${id}-problem`].filter(Boolean).join(" ") || undefined}
          onChange={(event) => change(completeDate(event.target.value, text))}
          onFocus={() => setLeft(false)}
          onBlur={() => setLeft(true)}
          onKeyDown={(event) => event.key === "Enter" && setLeft(true)}
          className={`${className} pr-12 ${shown ? "border-error!" : ""}`}
        />
        {!readOnly && (
          <>
            <input
              ref={calendar}
              type="date"
              aria-hidden
              tabIndex={-1}
              value={parseDateText(text)}
              min={min}
              max={max}
              disabled={disabled}
              onChange={(event) => change(toDateText(event.target.value))}
              className="pointer-events-none absolute right-0 bottom-0 h-full w-11 opacity-0"
            />
            <button
              type="button"
              aria-label={`Open calendar for ${calendarFor || label}`}
              disabled={disabled}
              onClick={openCalendar}
              className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-lg text-base-content/70 hover:text-base-content disabled:cursor-not-allowed"
            >
              <CalendarDays aria-hidden size={18} />
            </button>
          </>
        )}
      </div>
      {shown && <p id={`${id}-problem`} role="alert" className="text-sm text-error">{shown}</p>}
    </>
  );
}
