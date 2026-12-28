"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useId, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { useCouple } from "@/components/couple/CoupleProvider";
import { resolveTexts } from "@/engine/project.js";
import type { PieceModule, Project, ThemeEntry } from "@/themes/types";
import { fromText, hintFor, labelFor, shapeOf, toText, type TextShape } from "./texts";

type Props = { piece: PieceModule; project: Project; theme: ThemeEntry };

const LANG_NAMES: Record<string, string> = { en: "English", id: "Indonesian" };
const FILTER_FROM = 8;

/** The wording of one piece: each of its texts, empty for the theme's own, with Reset. */
export default function TextsEditor({ piece, project, theme }: Props) {
  const { save } = useCouple();
  const [query, setQuery] = useState("");
  const keys: string[] = piece.textKeys ?? [];
  const defaults = resolveTexts(theme.texts, project.lang, {}) as Record<string, any>;
  const own = (project.texts ?? {}) as Record<string, any>;
  const changed = keys.filter((k) => k in own).length;

  if (!keys.length) return <p className="text-sm text-base-content/70">{piece.name} has no wording to change.</p>;

  const q = query.trim().toLowerCase();
  const shown = q ? keys.filter((k) => labelFor(k).toLowerCase().includes(q) || toText(own[k] ?? defaults[k]).toLowerCase().includes(q)) : keys;

  const setText = (key: string, value: unknown) =>
    save((p) => {
      const texts = { ...(p.texts ?? {}) };
      if (value === undefined) delete texts[key];
      else texts[key] = value;
      return { texts };
    });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-base-content/70">
        {`Wording in ${LANG_NAMES[project.lang] ?? project.lang}, the couple's language (set it in Details). Empty uses the theme's wording, shown in grey. Changes apply to every piece that uses the same text.`}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {keys.length >= FILTER_FROM && (
          <label className="input input-sm w-full max-w-xs">
            <Search aria-hidden className="size-4 opacity-60" />
            <input type="search" placeholder="Find a text" aria-label="Find a text" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        )}
        <span className="text-xs text-base-content/70">{changed === 0 ? "All the theme's wording" : `${changed} of ${keys.length} changed`}</span>
      </div>
      {shown.length === 0 && <p className="text-sm text-base-content/70">No text matches “{query}”.</p>}
      <div className="flex flex-col gap-5">
        {shown.map((key) => (
          <TextField key={key} textKey={key} def={defaults[key]} value={own[key]} isOwn={key in own} onChange={(v) => setText(key, v)} />
        ))}
      </div>
    </div>
  );
}

function TextField({ textKey, def, value, isOwn, onChange }: { textKey: string; def: unknown; value: unknown; isOwn: boolean; onChange: (v: unknown) => void }) {
  const id = useId();
  const shape: TextShape = shapeOf(def ?? value);
  const label = labelFor(textKey);
  const hint = hintFor(textKey, shape);
  const placeholder = toText(def);
  const [draft, setDraft] = useState(() => toText(value));
  // A change from elsewhere (a reload after a conflict) replaces the draft; our own edits don't.
  const external = JSON.stringify(value ?? null);
  const [seen, setSeen] = useState(external);
  if (external !== seen) {
    setSeen(external);
    if (JSON.stringify(fromText(draft, shape) ?? null) !== external) setDraft(toText(value));
  }
  const lines = Math.max(placeholder.split("\n").length, draft.split("\n").length);

  const update = (s: string) => {
    setDraft(s);
    onChange(fromText(s, shape));
  };

  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {isOwn && <span className="badge badge-xs badge-soft badge-primary">Changed</span>}
        <span className="flex-1" />
        <button type="button" className="btn btn-xs btn-ghost" aria-label={`Reset ${label.toLowerCase()}`} disabled={!isOwn} onClick={() => update("")}>
          <RotateCcw className="size-3" /> Reset
        </button>
      </div>
      <textarea
        id={id}
        rows={Math.max(shape.kind === "text" ? 1 : 2, Math.min(8, lines))}
        placeholder={placeholder || undefined}
        spellCheck={false}
        aria-describedby={`${id}-hint`}
        className="textarea textarea-sm h-auto min-h-0 w-full leading-relaxed"
        value={draft}
        onChange={(e) => update(e.target.value)}
      />
      <p id={`${id}-hint`} className="mt-1 text-xs text-base-content/60">
        {[hint, placeholder ? "" : "Empty leaves this out."].filter(Boolean).join(" ")}
      </p>
    </div>
  );
}
