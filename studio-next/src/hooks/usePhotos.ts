"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { projectsService } from "@/services/api/projects";
import type { PhotoPurpose, Project } from "@/services/types/project";
import { queryKeys } from "./queryKeys";

// Uploads write straight to the server, which records the photo in project.json without
// bumping updatedAt. The cached copy gets the new file so the next autosave keeps it.
// Removing goes through useSaveProject().removePhoto so it rides on the next save.
export function usePhotos(id: string) {
  const qc = useQueryClient();
  const upload = useMutation({
    mutationFn: ({ file, purpose }: { file: File; purpose?: PhotoPurpose }) => projectsService.uploadPhoto(id, file, purpose),
    onSuccess: ({ file }, { purpose }) => {
      if (purpose) return;
      qc.setQueryData<Project>(queryKeys.project(id), (p) =>
        p && !(p.photos ?? []).includes(file)
          ? { ...p, photos: [...(p.photos ?? []), file], photoMeta: { ...(p.photoMeta ?? {}), [file]: p.photoMeta?.[file] ?? { role: "prewedding" } } }
          : p,
      );
    },
  });
  return { upload, url: (file: string, size?: "preview") => projectsService.photoUrl(id, file, size) };
}
