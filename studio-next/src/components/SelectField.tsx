"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";

interface SelectFieldProps {
  id: string;
  labelId: string;
  options: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** A choice that clears the value; hidden when not set */
  emptyLabel?: string;
  showSearch: boolean;
  disabled: boolean;
  invalid: boolean;
  describedBy?: string;
  className: string;
}

/** A dropdown that works with mouse, touch and keyboard. */
export function SelectField({
  id,
  labelId,
  options,
  value,
  onChange,
  placeholder,
  emptyLabel,
  showSearch,
  disabled,
  invalid,
  describedBy,
  className,
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLLIElement>(null);

  const selected = options.find((option) => option.value === value);
  const keyword = search.trim().toLowerCase();
  const items = keyword
    ? options.filter(({ label }) => label.toLowerCase().includes(keyword))
    : [...(emptyLabel ? [{ label: emptyLabel, value: "" }] : []), ...options];
  const activeId = items[activeIndex] ? `${listId}-${activeIndex}` : undefined;

  useEffect(() => {
    if (!open) return;
    panelRef.current?.scrollIntoView?.({ block: "nearest" });
    // On touch screens the keyboard only opens when the search box is tapped.
    if (!window.matchMedia("(pointer: coarse)").matches)
      searchRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (open) activeRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeIndex]);

  const openList = () => {
    setSearch("");
    setActiveIndex(
      Math.max(
        items.findIndex((item) => item.value === value),
        0,
      ),
    );
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setSearch("");
    triggerRef.current?.focus();
  };

  const choose = (next: string) => {
    onChange(next);
    close();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp") {
        event.preventDefault();
        openList();
      }
      return;
    }

    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      const step = key === "ArrowDown" ? 1 : -1;
      setActiveIndex((index) =>
        Math.min(Math.max(index + step, 0), Math.max(items.length - 1, 0)),
      );
    } else if (
      key === "Enter" ||
      (key === " " && event.target === triggerRef.current)
    ) {
      event.preventDefault();
      if (items[activeIndex]) choose(items[activeIndex].value);
    } else if (key === "Escape") {
      event.preventDefault();
      close();
    }
  };

  return (
    <div
      className="relative text-body"
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !showSearch ? activeId : undefined}
        aria-labelledby={`${labelId} ${id}`}
        data-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => (open ? close() : openList())}
        className={`${className} flex items-center justify-between gap-2 text-left ${
          disabled ? "cursor-not-allowed bg-base-200" : "cursor-pointer"
        }`}
      >
        <span className={`truncate ${selected ? "" : "text-base-content/70"}`}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown
          aria-hidden
          className={`size-4 shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          ref={panelRef}
          className="absolute z-99 mt-1 flex w-full flex-col gap-1 rounded-lg border border-base-300 bg-base-100 p-1 shadow-md"
        >
          {showSearch && (
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-label="Search options"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={activeId}
              autoComplete="off"
              placeholder="Search..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setActiveIndex(0);
              }}
              className="w-full border-b border-base-300 bg-base-100 px-3 py-2 text-base-content outline-none placeholder:text-base-content/70 focus:border-primary"
            />
          )}
          <ul
            id={listId}
            role="listbox"
            aria-labelledby={labelId}
            // Focus stays in the search box when an option is clicked.
            onMouseDown={(event) => event.preventDefault()}
            className="max-h-60 overflow-auto"
          >
            {items.map((item, index) => (
              <li
                key={item.value}
                ref={index === activeIndex ? activeRef : undefined}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={item.value === value}
                onMouseMove={() => setActiveIndex(index)}
                onClick={() => choose(item.value)}
                className={`cursor-pointer rounded-md px-3 py-2 pointer-coarse:py-3 ${
                  index === activeIndex ? "bg-base-200" : ""
                } ${item.value === value ? "font-medium text-primary" : ""}`}
              >
                {item.label}
              </li>
            ))}
          </ul>
          {items.length === 0 && (
            <p role="status" className="px-3 py-2 text-base-content/70">
              {keyword
                ? `No options match "${search.trim()}".`
                : "No options yet."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
