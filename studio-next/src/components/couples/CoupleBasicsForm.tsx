"use client";

import { Info } from "lucide-react";
import FormInput from "@/components/FormInput";

export type Basics = { bride: string; groom: string; lang: "" | "en" | "id" };

type Props = {
  value: Basics;
  onChange: (next: Basics) => void;
  showErrors?: boolean;
  islamicHint?: boolean;
};

export const basicsValid = (b: Basics) => !!b.bride.trim() && !!b.groom.trim() && !!b.lang;

export default function CoupleBasicsForm({ value, onChange, showErrors = false, islamicHint = false }: Props) {
  const set = (patch: Partial<Basics>) => onChange({ ...value, ...patch });
  return (
    <div className="grid max-w-xl gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormInput
          label="Bride's short name"
          required
          value={value.bride}
          onChange={(v) => set({ bride: String(v) })}
          placeholder="e.g. Nadia"
          error={showErrors && !value.bride.trim() ? "Enter the bride's short name." : undefined}
        />
        <FormInput
          label="Groom's short name"
          required
          value={value.groom}
          onChange={(v) => set({ groom: String(v) })}
          placeholder="e.g. Yoga"
          error={showErrors && !value.groom.trim() ? "Enter the groom's short name." : undefined}
        />
      </div>
      <FormInput
        label="Language"
        type="select"
        required
        value={value.lang}
        onChange={(v) => set({ lang: v === "id" ? "id" : v === "en" ? "en" : "" })}
        options={[{ label: "English", value: "en" }, { label: "Bahasa Indonesia", value: "id" }]}
        placeholder="Choose a language"
        helpText="The wording printed on every piece. You can change it later."
        error={showErrors && !value.lang ? "Choose a language." : undefined}
      />
      {islamicHint && (
        <p role="note" className="flex items-start gap-2 rounded-lg bg-base-200 p-3 text-sm text-base-content/80">
          <Info className="mt-0.5 size-4 shrink-0" />
          <span>This theme suits Islamic wording. You can switch it on in Details.</span>
        </p>
      )}
      <p className="text-sm text-base-content/70">
        You will add the full names, dates, venues and families on the next screen, once this couple is created.
      </p>
    </div>
  );
}
