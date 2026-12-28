"use client";

import { useState } from "react";
import FormInput from "@/components/FormInput";

const clean = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

type Props = { families: string[]; onChange: (families: string[]) => void };

/** One family per line. Blank lines stay while typing and are dropped from what is saved. */
export default function FamiliesField({ families, onChange }: Props) {
  const [text, setText] = useState(families.join("\n"));
  const [last, setLast] = useState(families);

  // The list changed from outside (a reload): show it.
  if (families !== last) {
    setLast(families);
    if (clean(text).join("\n") !== families.join("\n")) setText(families.join("\n"));
  }

  return (
    <FormInput
      label="Families"
      type="textarea"
      rows={4}
      value={text}
      placeholder={"Keluarga besar …\nKeluarga besar …"}
      helpText="One family per line, in order. Cards without a place for them leave this out."
      onChange={(v) => {
        const next = String(v);
        setText(next);
        const list = clean(next);
        setLast(list);
        onChange(list);
      }}
    />
  );
}
