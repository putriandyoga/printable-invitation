"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useId, useState } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { choiceLabel, choiceValue, countsValue, optionMax, optionValue } from "@/engine/options.js";

export type PhotoChoice = { file: string; prewedding: boolean; url: string };

type Props = {
  /** One entry of the piece's `options`. */
  opt: any;
  /** The piece's whole option list (defaultBy reads the other options). */
  options: any[];
  /** The options this couple set for the piece. */
  own: Record<string, any>;
  onChange: (key: string, value: unknown) => void;
  /** The couple's photos, pre-wedding first, for `choicesFrom: "photos"`. */
  photos?: PhotoChoice[];
};

const chip = (on: boolean) => `btn btn-sm join-item ${on ? "btn-neutral" : "bg-base-100"}`;

/** One option of a piece, drawn the way the old studio drew its type. */
export default function OptionControl({ opt, options, own, onChange, photos = [] }: Props) {
  const value = optionValue(opt, options, own);
  if (opt.type === "counts") return <CountsEditor opt={opt} own={own} onChange={(v) => onChange(opt.key, v)} />;
  if (opt.type === "photos") return <PhotoPicker opt={opt} value={value} photos={photos} onChange={(v) => onChange(opt.key, v)} />;
  if (opt.type === "choice") return <Choice opt={opt} value={value} photos={opt.choicesFrom === "photos" ? photos : []} onChange={(v) => onChange(opt.key, v)} />;
  if (opt.type === "bool") {
    return (
      <label className="flex cursor-pointer items-start gap-3 text-sm sm:col-span-2">
        <input type="checkbox" className="checkbox checkbox-sm mt-0.5" checked={!!value} onChange={(e) => onChange(opt.key, e.target.checked)} />
        <span>{opt.label}</span>
      </label>
    );
  }
  if (opt.type === "number") return <NumberField opt={{ ...opt, max: optionMax(opt, options, own) }} value={value} onChange={(v) => onChange(opt.key, v)} />;
  if (opt.type === "text") return <TextField opt={opt} value={value} onChange={(v) => onChange(opt.key, v)} />;
  return null;
}

function Choice({ opt, value, photos, onChange }: { opt: any; value: unknown; photos: PhotoChoice[]; onChange: (v: unknown) => void }) {
  const fixed = (opt.choices ?? []) as unknown[];
  const extra = photos.filter((p) => !fixed.some((c) => choiceValue(c) === p.file));
  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">{opt.label}</legend>
      <div className="flex flex-wrap gap-2">
        <div className="join flex-wrap">
          {fixed.map((c) => {
            const v = choiceValue(c);
            const label = choiceLabel(c);
            // under "Card stock", "card" in every stock's name only made the row wrap at 1024 wide
            const shown = opt.key === "stock" ? label.replace(/ card\b/i, "") : label;
            return (
              <button key={String(v)} type="button" aria-pressed={v === value} title={shown === label ? undefined : label} className={chip(v === value)} onClick={() => onChange(v)}>
                {shown}
              </button>
            );
          })}
        </div>
        {extra.map((p) => (
          <button
            key={p.file}
            type="button"
            aria-pressed={p.file === value}
            aria-label={p.prewedding ? `${p.file} (pre-wedding)` : p.file}
            title={p.file}
            onClick={() => onChange(p.file)}
            className={`relative size-14 overflow-hidden rounded-md border-2 bg-base-200 ${p.file === value ? "border-neutral" : "border-base-300 hover:border-base-content/40"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        ))}
      </div>
      {opt.choicesFrom === "photos" && photos.length === 0 && (
        <p className="mt-1.5 text-xs text-base-content/70">Add photos in the Photos tab to choose one here.</p>
      )}
    </fieldset>
  );
}

/** Several of the couple's photos. None picked means every pre-wedding photo. */
function PhotoPicker({ opt, value, photos, onChange }: { opt: any; value: unknown; photos: PhotoChoice[]; onChange: (v: string[]) => void }) {
  // a chosen photo that was deleted since isn't shown, so it isn't counted, numbered or kept either
  const kept = new Set(photos.map((p) => p.file));
  const picked = Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && kept.has(v)) : [];
  const all = picked.length === 0;
  const toggle = (file: string) => onChange(picked.includes(file) ? picked.filter((f) => f !== file) : [...picked, file]);
  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">{opt.label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={all} className={`btn btn-sm ${all ? "btn-neutral" : "bg-base-100"}`} onClick={() => onChange([])}>
          All pre-wedding photos
        </button>
        {photos.map((p) => {
          const on = picked.includes(p.file);
          return (
            <button
              key={p.file}
              type="button"
              aria-pressed={on}
              aria-label={p.prewedding ? `${p.file} (pre-wedding)` : p.file}
              title={p.file}
              onClick={() => toggle(p.file)}
              className={`relative size-14 overflow-hidden rounded-md border-2 bg-base-200 ${on ? "border-neutral" : "border-base-300 hover:border-base-content/40"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" loading="lazy" className="size-full object-cover" />
              {on && <span aria-hidden className="badge badge-neutral badge-xs absolute right-0.5 top-0.5">{picked.indexOf(p.file) + 1}</span>}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-base-content/70">
        {photos.length === 0 ? "Add photos in the Photos tab to choose them here." : all ? "Prints every pre-wedding photo. Tap photos to print only those, in the order you tap." : `${picked.length} chosen, printed in the order shown by the numbers.`}
      </p>
    </fieldset>
  );
}

function NumberField({ opt, value, onChange }: { opt: any; value: unknown; onChange: (v: number) => void }) {
  const id = useId();
  // While typing, an empty or half-typed number stays on screen without being saved.
  const [draft, setDraft] = useState<string | null>(null);
  const range = Number.isFinite(opt.min) && Number.isFinite(opt.max) ? `From ${opt.min} to ${opt.max}` : "";
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{opt.label}</label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={opt.min}
        max={opt.max}
        className="input input-sm w-32"
        value={draft ?? String(value ?? "")}
        aria-describedby={range ? `${id}-range` : undefined}
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          if (v !== "" && Number.isFinite(Number(v))) onChange(Number(v));
        }}
        onBlur={() => setDraft(null)}
      />
      {range && <p id={`${id}-range`} className="mt-1 text-xs text-base-content/60">{range}</p>}
    </div>
  );
}

function TextField({ opt, value, onChange }: { opt: any; value: unknown; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="min-w-0 sm:col-span-2">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{opt.label}</label>
      <input id={id} type="text" className="input input-sm w-full" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

const KIND_NOTES: Record<string, string> = { duplex: "(both sides)", full: "(whole sheet)" };
const clampCount = (n: unknown) => Math.max(0, Math.min(200, Math.round(Number(n)) || 0));

function CountsEditor({ opt, own, onChange }: { opt: any; own: Record<string, any>; onChange: (v: Record<string, number>) => void }) {
  const counts = countsValue(opt, own) as Record<string, number>;
  const total = Object.values(counts).reduce((a, b) => a + (Number(b) || 0), 0);
  const groups: { name: string; items: any[] }[] = [];
  for (const it of opt.items ?? []) {
    let g = groups.find((x) => x.name === it.group);
    if (!g) groups.push((g = { name: it.group, items: [] }));
    g.items.push(it);
  }
  const set = (key: string, n: unknown) => onChange({ ...counts, [key]: clampCount(n) });
  return (
    <details className="group rounded-lg border border-base-300 bg-base-100 sm:col-span-2">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
        <span>{opt.label}</span>
        <span className="badge badge-sm badge-ghost ml-auto font-normal">{total} in all</span>
      </summary>
      <div className="space-y-4 border-t border-base-300 px-3 py-3">
        {groups.map((g) => (
          <fieldset key={g.name ?? "pieces"} className="min-w-0">
            <legend className="mb-2 text-xs font-medium text-base-content/70">{g.name || "Pieces"}</legend>
            <ul className="grid gap-x-6 gap-y-2 md:grid-cols-2">
              {g.items.map((it) => (
                <Stepper key={it.key} label={it.label} note={KIND_NOTES[it.kind]} value={counts[it.key] ?? it.default ?? 0} onChange={(n) => set(it.key, n)} />
              ))}
            </ul>
          </fieldset>
        ))}
      </div>
    </details>
  );
}

function Stepper({ label, note, value, onChange }: { label: string; note?: string; value: number; onChange: (n: number) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <li className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="min-w-0 text-sm">
        {label}
        {note && <span className="text-xs text-base-content/60"> {note}</span>}
      </label>
      <div className="join shrink-0">
        <button type="button" className="btn btn-xs btn-square join-item" aria-label={`Fewer: ${label}`} title={`Fewer: ${label}`} disabled={value <= 0} onClick={() => onChange(value - 1)}>
          <Minus className="size-3" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={200}
          className="input input-xs join-item w-14 text-center"
          value={draft ?? String(value)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== null) onChange(clampCount(draft));
            setDraft(null);
          }}
        />
        <button type="button" className="btn btn-xs btn-square join-item" aria-label={`More: ${label}`} title={`More: ${label}`} disabled={value >= 200} onClick={() => onChange(value + 1)}>
          <Plus className="size-3" />
        </button>
      </div>
    </li>
  );
}
