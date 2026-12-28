"use client";

import FormInput from "@/components/FormInput";

type Props = {
  lang: string;
  religious: { bismillah: boolean; islamic: boolean };
  onLang: (lang: string) => void;
  onReligious: (patch: Partial<{ bismillah: boolean; islamic: boolean }>) => void;
};

export default function ReligiousFields({ lang, religious, onLang, onReligious }: Props) {
  return (
    <div className="space-y-5">
      <FormInput
        label="Language"
        type="select"
        value={lang}
        options={[{ value: "en", label: "English" }, { value: "id", label: "Indonesian" }]}
        onChange={(v) => onLang(String(v))}
        helpText="The language of the card texts and of the dates printed on them."
        className="max-w-sm"
      />
      <FormInput
        label="Bismillah"
        type="checkbox"
        value={religious?.bismillah}
        onChange={(v) => onReligious({ bismillah: Boolean(v) })}
        helpText="Shown where a piece has room for it."
      />
      <FormInput
        label="Islamic greetings and verse"
        type="checkbox"
        value={religious?.islamic}
        onChange={(v) => onReligious({ islamic: Boolean(v) })}
        helpText="Salam, InsyaAllah, Allah SWT, the verse and Alhamdulillah, on pieces that have them. Off prints neutral wording."
      />
    </div>
  );
}
