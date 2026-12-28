"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { usePhotos } from "@/hooks/usePhotos";

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

/** Add photos by choosing files or dropping them here. Files go up one by one. */
export default function PhotoUpload({ projectId }: { projectId: string }) {
  const { upload } = usePhotos(projectId);
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [over, setOver] = useState(false);

  const run = async (picked: File[]) => {
    const files = picked.filter((f) => ACCEPT.includes(f.type));
    const skipped = picked.filter((f) => !ACCEPT.includes(f.type)).map((f) => `${f.name}: only JPG, PNG and WebP photos work.`);
    const failed: string[] = [...skipped];
    for (let i = 0; i < files.length; i++) {
      setProgress(files.length > 1 ? `Uploading ${i + 1} of ${files.length}…` : "Uploading…");
      try {
        await upload.mutateAsync({ file: files[i] });
      } catch (e) {
        failed.push(`${files[i].name}: ${e instanceof Error ? e.message : "the upload failed."}`);
      }
    }
    setProgress("");
    setErrors(failed);
  };

  const busy = Boolean(progress);
  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) void run([...e.dataTransfer.files]); }}
        className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${over ? "border-primary bg-primary/5" : "border-base-300 bg-base-100"}`}
      >
        <ImagePlus aria-hidden className="size-8 text-base-content/60" strokeWidth={1.5} />
        <div>
          <p className="font-medium">Drop photos here</p>
          <p className="text-sm text-base-content/70">or choose files. JPG, PNG or WebP, up to 25 MB each.</p>
        </div>
        <button type="button" className="btn btn-sm btn-neutral" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? progress : "Add photos"}
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT.join(",")}
          className="sr-only"
          aria-label="Choose photos"
          tabIndex={-1}
          onChange={(e) => { const list = [...(e.target.files ?? [])]; e.target.value = ""; void run(list); }}
        />
      </div>
      <p role="status" className="sr-only">{progress}</p>
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 text-sm text-error">
          {errors.map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}
    </div>
  );
}
