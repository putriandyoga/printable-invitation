"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from "lucide-react";
import { useProjectActions } from "@/hooks/useProjects";
import { useThemes } from "@/hooks/useThemes";
import { projectsService } from "@/services/api/projects";
import ThemePicker from "./ThemePicker";
import CoupleBasicsForm, { basicsValid, type Basics } from "./CoupleBasicsForm";

const STEPS = ["Theme", "Details", "Photos"] as const;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

type Picked = { key: string; file: File; url: string };
let keySeq = 0;
const makeUrl = (f: File) => (typeof URL.createObjectURL === "function" ? URL.createObjectURL(f) : "");

// The sticky bar covers the bottom of the window: a control focused under it scrolls up past it.
const PAST_BAR = "[&_a]:scroll-mb-24 [&_button]:scroll-mb-24 [&_input]:scroll-mb-24 [&_[role=radio]]:scroll-mb-24";

export default function NewCoupleWizard({ initialTheme = "" }: { initialTheme?: string }) {
  const router = useRouter();
  const { create } = useProjectActions();
  const themes = useThemes();
  const [step, setStep] = useState(0);
  const [pickedId, setThemeId] = useState(initialTheme);
  const [basics, setBasics] = useState<Basics>({ bride: "", groom: "", lang: "" });
  const [showErrors, setShowErrors] = useState(false);
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [rejected, setRejected] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [createdId, setCreatedId] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);

  useEffect(() => () => urls.current.forEach((u) => u && URL.revokeObjectURL?.(u)), []);

  // A ?theme= that isn't installed counts as nothing picked.
  const theme = useMemo(() => themes.data?.find((t) => t.id === pickedId), [themes.data, pickedId]);
  const themeId = theme?.id ?? "";

  const addFiles = (list: FileList | File[] | null) => {
    if (!list) return;
    const files = Array.from(list);
    const ok = files.filter((f) => IMAGE_TYPES.includes(f.type));
    setRejected(files.length - ok.length);
    const picked = ok.map((file) => {
      const url = makeUrl(file);
      urls.current.push(url);
      return { key: `p${++keySeq}`, file, url };
    });
    setPhotos((p) => [...p, ...picked]);
  };

  const next = () => {
    if (step === 0 && !themeId) return;
    if (step === 1 && !basicsValid(basics)) { setShowErrors(true); return; }
    setStep((s) => s + 1);
  };

  const finish = async () => {
    setBusy(true);
    setError("");
    try {
      let id = createdId;
      if (!id) {
        const p = await create.mutateAsync({
          themeId, bride: basics.bride.trim(), groom: basics.groom.trim(), lang: basics.lang === "id" ? "id" : "en",
        });
        id = p.id;
        setCreatedId(id);
      }
      // Photos that were saved stay saved: a retry only sends the ones still in the list.
      let remaining = photos;
      for (const p of photos) {
        await projectsService.uploadPhoto(id, p.file);
        remaining = remaining.filter((r) => r.key !== p.key);
        setPhotos(remaining);
      }
      router.push(`/couples/${id}`);
    } catch (e) {
      setError(`${(e as Error).message || "Something went wrong."} Try again, or skip the photos and add them later.`);
      setBusy(false);
    }
  };

  const openWithoutPhotos = () => router.push(`/couples/${createdId}`);

  return (
    <div className="flex flex-col gap-8">
      <ol aria-label="Progress" className="steps w-full max-w-xl">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? "step" : undefined}
            className={`step ${i <= step ? "step-primary" : ""}`}
          >
            <span className={i === step ? "font-medium" : "text-base-content/70"}>{label}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section aria-labelledby="step-title" className={`flex flex-col gap-4 ${PAST_BAR}`}>
          <div>
            <h2 id="step-title" className="heading-h3">Pick a theme</h2>
            <p className="text-body text-base-content/70">Every piece of the set follows it. You can change the theme later.</p>
          </div>
          <ThemePicker value={themeId} onChange={setThemeId} />
        </section>
      )}

      {step === 1 && (
        <section aria-labelledby="step-title" className={`flex flex-col gap-4 ${PAST_BAR}`}>
          <div>
            <h2 id="step-title" className="heading-h3">Who is getting married?</h2>
            <p className="text-body text-base-content/70">Just the basics for now.</p>
          </div>
          {/* Enter in a name box goes on, as Next does; not the Enter that ends an IME composition */}
          <div
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
              if ((e.target as HTMLElement).tagName !== "INPUT") return;
              e.preventDefault();
              next();
            }}
          >
            <CoupleBasicsForm value={basics} onChange={setBasics} showErrors={showErrors} islamicHint={!!theme?.suggestsIslamic} />
          </div>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="step-title" className={`flex flex-col gap-4 ${PAST_BAR}`}>
          <div>
            <h2 id="step-title" className="heading-h3">Pre-wedding photos</h2>
            <p className="text-body text-base-content/70">Optional. You can add or change them any time.</p>
          </div>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
            className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              dragging ? "border-primary bg-base-200" : "border-base-300"
            }`}
          >
            <ImagePlus className="size-8 text-base-content/70" strokeWidth={1.5} />
            <p className="text-body">Drop photos here</p>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => inputRef.current?.click()}>
              Choose photos
            </button>
            <input
              ref={inputRef}
              type="file"
              multiple
              hidden
              accept={IMAGE_TYPES.join(",")}
              aria-label="Choose photos"
              onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
            />
            <p className="text-xs text-base-content/70">JPG, PNG or WebP.</p>
          </div>
          {rejected > 0 && (
            <p role="alert" className="text-sm text-error">
              {rejected} file{rejected > 1 ? "s were" : " was"} skipped. Only JPG, PNG and WebP photos work.
            </p>
          )}
          {photos.length > 0 && (
            <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(7rem,1fr))]">
              {photos.map((p) => (
                <li key={p.key} className="relative aspect-square overflow-hidden rounded-lg bg-base-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.url && <img src={p.url} alt={p.file.name} className="size-full object-cover" />}
                  <button
                    type="button"
                    aria-label={`Remove ${p.file.name}`} title={`Remove ${p.file.name}`}
                    disabled={busy}
                    onClick={() => setPhotos((all) => all.filter((x) => x.key !== p.key))}
                    className="btn btn-circle btn-xs absolute right-1 top-1"
                  >
                    <X className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && (
            <div role="alert" className="flex flex-col gap-2 rounded-lg border border-error/40 p-4 text-sm">
              <p className="text-error">{error}</p>
              {createdId && (
                <button type="button" className="btn btn-sm btn-outline w-fit" onClick={openWithoutPhotos}>
                  Open the couple without them
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* stays at the foot of the screen, so Next is in reach under the long list of themes */}
      <div
        data-testid="wizard-actions"
        className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-base-300 bg-base-200/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
      >
        <div className="flex min-w-0 items-center gap-3">
          {step > 0 && !createdId && (
            <button type="button" className="btn btn-ghost gap-2" disabled={busy} onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft className="size-4" /> Back
            </button>
          )}
          {step === 0 && (
            <p role="status" className="truncate text-sm text-base-content/70">
              {theme ? <>Chosen: <span className="font-medium text-base-content">{theme.name}</span></> : "Click a theme to choose it."}
            </p>
          )}
        </div>
        {step < 2 ? (
          <button type="button" className="btn btn-primary gap-2" disabled={step === 0 && !themeId} onClick={next}>
            Next <ArrowRight className="size-4" />
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {photos.length > 0 && !busy && (
              <button type="button" className="btn btn-ghost" onClick={() => setPhotos([])}>Remove all</button>
            )}
            <button type="button" className="btn btn-primary gap-2" disabled={busy} onClick={finish}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {busy ? "Creating" : "Create couple"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
