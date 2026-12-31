"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, ImageOff, Trash2 } from "lucide-react";
import { usePhotos } from "@/hooks/usePhotos";
import { useProject } from "@/hooks/useProject";
import { IndicatorEmpty } from "@/components/IndicatorEmptyData";
import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorLoading } from "@/components/IndicatorLoading";
import ConfirmButton from "./ConfirmButton";
import { useCouple } from "./CoupleProvider";
import PhotoUpload from "./PhotoUpload";

type Role = "prewedding" | "other";
const ROLES: { value: Role; label: string }[] = [
  { value: "prewedding", label: "Pre-wedding" },
  { value: "other", label: "Other" },
];

/** The couple's photos: tag, reorder and remove them. Order matters, the cards use the first ones. */
export default function PhotoGrid() {
  const { id, save, removePhoto } = useCouple();
  const { data: project, isPending, error, refetch } = useProject(id);
  const { url } = usePhotos(id);
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  const [dragging, setDragging] = useState<string | null>(null);

  if (isPending) return <IndicatorLoading text="Loading photos" />;
  if (error || !project) return <IndicatorError message={error?.message} onRetry={() => void refetch()} />;

  const photos: string[] = project.photos ?? [];
  const roleOf = (file: string): Role => project.photoMeta?.[file]?.role ?? "prewedding";
  const setRole = (file: string, role: Role) =>
    save((p) => ({ photoMeta: { ...(p.photoMeta ?? {}), [file]: { ...(p.photoMeta?.[file] ?? {}), role } } }));
  const reorder = (from: number, to: number) => {
    if (to < 0 || to >= photos.length || from === to) return;
    const next = [...photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    save({ photos: next });
  };

  return (
    <div className="space-y-6">
      <PhotoUpload projectId={id} />
      {photos.length === 0 ? (
        <IndicatorEmpty
          icon={ImageOff}
          message="No photos yet"
          description="Pieces with photo frames show a plain placeholder until you add some. Pre-wedding photos fill the frames first."
          color="neutral"
        />
      ) : (
        <>
          <p className="text-sm text-base-content/70">
            The first photos fill the frames on the cards. Drag a photo, or use the arrows, to change the order.
          </p>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {photos.map((file, i) => (
              <li
                key={file}
                draggable
                onDragStart={() => setDragging(file)}
                onDragEnd={() => setDragging(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragging) reorder(photos.indexOf(dragging), i);
                  setDragging(null);
                }}
                className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-base-300 bg-base-100 ${dragging === file ? "opacity-50" : ""}`}
              >
                <div className="relative aspect-4/3 bg-base-200">
                  {missing[file] ? (
                    <div className="flex size-full flex-col items-center justify-center gap-1 p-3 text-center text-xs text-base-content/70">
                      <ImageOff aria-hidden className="size-6" />
                      This file is missing on disk. Remove it, or upload it again.
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={url(file, "preview")}
                      alt={`Photo ${i + 1}`}
                      loading="lazy"
                      draggable={false}
                      className="size-full object-cover"
                      onError={() => setMissing((m) => ({ ...m, [file]: true }))}
                    />
                  )}
                  <span className="absolute top-2 left-2 rounded bg-base-100/90 px-2 py-0.5 text-xs font-medium">{i + 1}</span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-3 p-3">
                  <p className="truncate text-xs text-base-content/70" title={file}>{file}</p>
                  <div role="group" aria-label={`Role of ${file}`} className="join w-full">
                    {ROLES.map((r) => (
                      <button
                        key={r.value}
                        type="button"
                        aria-pressed={roleOf(file) === r.value}
                        onClick={() => setRole(file, r.value)}
                        className={`btn btn-xs join-item flex-1 ${roleOf(file) === r.value ? "btn-neutral" : ""}`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <button type="button" className="btn btn-xs btn-ghost btn-square" aria-label={`Move ${file} earlier`} title={`Move ${file} earlier`} disabled={i === 0} onClick={() => reorder(i, i - 1)}>
                      <ArrowLeft className="size-4" />
                    </button>
                    <button type="button" className="btn btn-xs btn-ghost btn-square" aria-label={`Move ${file} later`} title={`Move ${file} later`} disabled={i === photos.length - 1} onClick={() => reorder(i, i + 1)}>
                      <ArrowRight className="size-4" />
                    </button>
                    <span className="flex-1" />
                    <ConfirmButton
                      label="Remove"
                      question="Remove this photo?"
                      confirmLabel="Yes, remove"
                      className="btn btn-xs btn-ghost text-error"
                      icon={<Trash2 className="size-3.5" />}
                      onConfirm={() => removePhoto(file)}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
