"use client";

import FormInput from "@/components/FormInput";

export type PersonKey = "short" | "full" | "title" | "father" | "mother" | "relation" | "nickname" | "nicknamePrefix" | "instagram";
export type PersonField = { key: PersonKey; label: string; placeholder?: string; helpText?: string };

export const COUPLE_FIELDS: PersonField[] = [
  { key: "short", label: "Short name", helpText: "As it shows on most cards" },
  { key: "full", label: "Full name" },
  { key: "title", label: "Title", placeholder: "S.Pd." },
  { key: "nickname", label: "Nickname" },
  { key: "nicknamePrefix", label: "Nickname intro", placeholder: "biasa disapa", helpText: "The words before the nickname" },
  { key: "instagram", label: "Instagram", placeholder: "@name" },
];

export const PARENT_FIELDS: PersonField[] = [
  { key: "father", label: "Father", placeholder: "Mr. …" },
  { key: "mother", label: "Mother", placeholder: "Mrs. …" },
  { key: "relation", label: "Relation", placeholder: "First daughter of" },
];

type Props = {
  legend: string;
  fields: PersonField[];
  values: Record<string, string>;
  onChange: (key: PersonKey, value: string) => void;
};

/** One person's fields in a labelled group, so two people can share the same labels. */
export default function PersonFields({ legend, fields, values, onChange }: Props) {
  return (
    <fieldset className="min-w-0 space-y-4">
      <legend className="mb-3 text-sm font-medium text-base-content">{legend}</legend>
      {fields.map((f) => (
        <FormInput
          key={f.key}
          label={f.label}
          placeholder={f.placeholder}
          helpText={f.helpText}
          value={values?.[f.key] ?? ""}
          onChange={(v) => onChange(f.key, String(v))}
        />
      ))}
    </fieldset>
  );
}
