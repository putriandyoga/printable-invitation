"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ImageUp, Plus, Trash2, X } from "lucide-react";
import FormInput from "@/components/FormInput";
import { dateWords } from "@/engine/dates";
import { usePhotos } from "@/hooks/usePhotos";
import ConfirmButton from "./ConfirmButton";

export type PrintEvent = {
  id: string; type: string; name: string; date: string; start: string; end: string;
  venue: string; address: string; mapUrl: string; qr: string; map: string;
};

export const EVENT_TYPES = [
  { value: "akad", label: "Akad nikah" },
  { value: "pemberkatan", label: "Pemberkatan" },
  { value: "ceremony", label: "Ceremony" },
  { value: "resepsi", label: "Resepsi" },
  { value: "other", label: "Other" },
];
export const typeName = (type: string) => EVENT_TYPES.find((t) => t.value === type)?.label ?? "";
const blankEvent = (id: string, type: string, name: string, start: string): PrintEvent => ({ id, type, name, date: "", start, end: "", venue: "", address: "", mapUrl: "", qr: "", map: "" });

type Mode = "both" | "resepsi" | "custom";
const modeOf = (events: PrintEvent[]): Mode => {
  const types = events.map((e) => e.type);
  if (types.length === 1 && types[0] === "resepsi") return "resepsi";
  if (types.length === 2 && types.includes("akad") && types.includes("resepsi")) return "both";
  return "custom";
};

type Props = {
  projectId: string; events: PrintEvent[]; hiddenEvents?: PrintEvent[]; lang: string;
  /** The couple's photos: an old project kept its location QR among them. */
  photos?: string[];
  onChange: (patch: { events: PrintEvent[]; hiddenEvents?: PrintEvent[] }) => void;
};

export default function EventFields({ projectId, events, hiddenEvents = [], lang, photos = [], onChange: emit }: Props) {
  const onChange = (next: PrintEvent[]) => emit({ events: next });
  const mode = modeOf(events);

  // "Resepsi only" moves the akad into the project's hiddenEvents, so it survives a reload
  // and switching back restores it. Pieces ignore hiddenEvents.
  const setMode = (next: Mode) => {
    if (next === mode) return;
    const resepsi = events.find((e) => e.type === "resepsi") ?? blankEvent("resepsi", "resepsi", "Resepsi", "08.00");
    if (next === "resepsi") {
      const akad = events.filter((e) => e.type === "akad");
      emit({ events: [resepsi], hiddenEvents: [...hiddenEvents.filter((h) => h.type !== "akad"), ...akad] });
    } else {
      const akad = events.find((e) => e.type === "akad") ?? hiddenEvents.find((h) => h.type === "akad") ?? blankEvent("akad", "akad", "Akad nikah", "07.00");
      emit({ events: [akad, resepsi], hiddenEvents: hiddenEvents.filter((h) => h.type !== "akad") });
    }
  };

  const patch = (i: number, p: Partial<PrintEvent>) => onChange(events.map((e, n) => (n === i ? { ...e, ...p } : e)));
  const move = (i: number, to: number) => {
    const next = [...events];
    const [item] = next.splice(i, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  // what a QR can be picked from: the photos, then every event's QR (one venue, one QR)
  const pictures = [...new Set([...photos, ...events.map((e) => e.qr), ...hiddenEvents.map((e) => e.qr)])].filter(Boolean);
  const add = () => {
    const taken = new Set(events.map((e) => e.id));
    let n = events.length + 1;
    while (taken.has(`event-${n}`)) n++;
    onChange([...events, blankEvent(`event-${n}`, "other", "", "")]);
  };

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Which events are printed?</legend>
        <div role="radiogroup" aria-label="Which events are printed?" className="join">
          {([["both", "Akad and Resepsi"], ["resepsi", "Resepsi only"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              onClick={() => setMode(value)}
              className={`btn join-item btn-sm ${mode === value ? "btn-neutral" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === "custom" && <p className="mt-2 text-xs text-base-content/70">This couple has a custom list of events. Pick one above to reset it to a standard list.</p>}
      </fieldset>

      {events.length === 0 && <p className="text-sm text-base-content/70">No events yet. Add one below.</p>}

      {events.map((ev, i) => (
        <EventCard
          key={ev.id}
          projectId={projectId}
          ev={ev}
          index={i}
          count={events.length}
          lang={lang}
          qrChoices={pictures.filter((f) => f !== ev.qr)}
          onPatch={(p) => patch(i, p)}
          onMove={(to) => move(i, to)}
          onRemove={() => onChange(events.filter((_, n) => n !== i))}
        />
      ))}

      <button type="button" onClick={add} className="btn btn-sm btn-outline border-base-300">
        <Plus className="size-4" />Add an event
      </button>
    </div>
  );
}

type CardProps = {
  projectId: string; ev: PrintEvent; index: number; count: number; lang: string; qrChoices: string[];
  onPatch: (p: Partial<PrintEvent>) => void; onMove: (to: number) => void; onRemove: () => void;
};

function EventCard({ projectId, ev, index, count, lang, qrChoices, onPatch, onMove, onRemove }: CardProps) {
  const title = ev.name || typeName(ev.type) || "Event";
  const words = dateWords(ev.date, lang)?.long;
  return (
    <fieldset className="min-w-0 space-y-4 rounded-lg border border-base-300 p-4" data-event={ev.id}>
      <legend className="px-2 text-sm font-medium">{index + 1}. {title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          label="Type"
          type="select"
          value={ev.type}
          options={EVENT_TYPES}
          onChange={(v) => {
            const type = String(v);
            // A name that was just the type's own name follows the type.
            const follows = !ev.name || ev.name === typeName(ev.type);
            onPatch({ type, ...(follows ? { name: typeName(type) } : {}) });
          }}
        />
        <FormInput label="Name" value={ev.name} placeholder={typeName(ev.type)} onChange={(v) => onPatch({ name: String(v) })} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormInput label="Date" type="date" calendarFor={title} value={ev.date} helpText={words || undefined} onChange={(v) => onPatch({ date: String(v) })} />
        <FormInput label="Start" value={ev.start} placeholder="07.00" onChange={(v) => onPatch({ start: String(v) })} />
        <FormInput label="End" value={ev.end} placeholder="09.00" onChange={(v) => onPatch({ end: String(v) })} />
      </div>
      <FormInput label="Venue" value={ev.venue} onChange={(v) => onPatch({ venue: String(v) })} />
      <FormInput label="Address" type="textarea" rows={2} value={ev.address} onChange={(v) => onPatch({ address: String(v) })} />
      <FormInput label="Map link" value={ev.mapUrl} placeholder="https://maps.app.goo.gl/…" onChange={(v) => onPatch({ mapUrl: String(v) })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <ImageSlot projectId={projectId} purpose="qr" title="Location QR" noun={`location QR for ${title}`} file={ev.qr} choices={qrChoices} onFile={(qr) => onPatch({ qr })} />
        <ImageSlot projectId={projectId} purpose="map" title="Venue map image" noun={`venue map for ${title}`} file={ev.map} onFile={(map) => onPatch({ map })} />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-base-300 pt-3">
        <button type="button" className="btn btn-sm btn-ghost" aria-label={`Move ${title} up`} disabled={index === 0} onClick={() => onMove(index - 1)}>
          <ArrowUp className="size-4" />Move up
        </button>
        <button type="button" className="btn btn-sm btn-ghost" aria-label={`Move ${title} down`} disabled={index === count - 1} onClick={() => onMove(index + 1)}>
          <ArrowDown className="size-4" />Move down
        </button>
        <span className="flex-1" />
        <ConfirmButton
          label="Remove event"
          ariaLabel={`Remove ${title}`}
          question={`Remove ${title}? Its date, times and venue go with it.`}
          confirmLabel="Remove"
          icon={<Trash2 className="size-4" />}
          onConfirm={onRemove}
        />
      </div>
    </fieldset>
  );
}

type SlotProps = {
  projectId: string; purpose: "qr" | "map"; title: string; noun: string; file: string; onFile: (file: string) => void;
  /** Pictures the couple already has that can be picked instead of uploading. */
  choices?: string[];
};

/**
 * A QR or map image of one event. It is stored with the couple but is not one of its photos. With
 * `choices`, one of the couple's pictures can be picked instead.
 */
function ImageSlot({ projectId, purpose, title, noun, file, onFile, choices = [] }: SlotProps) {
  const { upload, url } = usePhotos(projectId);
  const [error, setError] = useState("");
  const [broken, setBroken] = useState(false);
  const pick = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    setError("");
    try {
      const res = await upload.mutateAsync({ file: f, purpose });
      setBroken(false);
      onFile(res.file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The upload failed.");
    }
  };
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{title}</p>
      <div className="flex items-center gap-3">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded border border-base-300 bg-base-200 text-xs text-base-content/60">
          {file && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url(file, "preview")} alt={`${title} preview`} className="size-full object-contain" onError={() => setBroken(true)} />
          ) : file ? "Missing" : "None"}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="btn btn-sm btn-outline border-base-300 focus-within:outline-2 focus-within:outline-primary">
            <ImageUp className="size-4" aria-hidden />
            {upload.isPending ? "Uploading…" : file ? "Replace" : "Upload"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label={`Upload ${noun}`}
              disabled={upload.isPending}
              onChange={(e) => { void pick(e.target.files); e.target.value = ""; }}
            />
          </label>
          {file && (
            <button type="button" className="btn btn-sm btn-ghost" aria-label={`Clear ${noun}`} onClick={() => onFile("")}>
              <X className="size-4" />Clear
            </button>
          )}
        </div>
      </div>
      {choices.length > 0 && (
        <select
          className="select select-sm w-full max-w-xs"
          aria-label={`Pick the ${noun} from this couple's pictures`}
          value=""
          onChange={(e) => {
            if (!e.target.value) return;
            setBroken(false);
            onFile(e.target.value);
          }}
        >
          <option value="">Pick a picture…</option>
          {choices.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      )}
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
    </div>
  );
}
