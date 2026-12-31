import { createCrudService } from "@/services/core/createCrudService";
import type { DuplicateInput, ImportResult, NewProjectInput, PhotoPurpose, Project, ProjectSummary } from "@/services/types/project";
import { api } from "./apiClient";

const KEEPALIVE_MAX = 60 * 1024;

const crud = createCrudService<Project, ProjectSummary>("/projects", { api });

export const projectsService = {
  list: (opts: { archived?: boolean } = {}) => crud.getAll(opts.archived ? "?archived=1" : ""),
  get: (id: string) => crud.getDetail(id),
  create: (input: NewProjectInput) => crud.create(input),
  // The body is the whole project (with the updatedAt the editor loaded) plus the photos it deleted.
  // keepalive lets the request finish after the page is closed; browsers allow it only for a body
  // up to 64 KB, so a bigger project is sent as a normal request.
  update: (project: Project, { removedPhotos = [], signal, keepalive = false }: { removedPhotos?: string[]; signal?: AbortSignal; keepalive?: boolean } = {}) => {
    const body = { ...project, removedPhotos };
    const outlive = keepalive && new Blob([JSON.stringify(body)]).size <= KEEPALIVE_MAX;
    const config = { ...(signal ? { signal } : {}), ...(outlive ? { adapter: "fetch" as const, fetchOptions: { keepalive: true } } : {}) };
    return crud.update(project.id, body, Object.keys(config).length ? config : undefined);
  },
  duplicate: (id: string, input: DuplicateInput = {}) => api.apiRequest<Project>("POST", `/projects/${encodeURIComponent(id)}/duplicate`, input),
  archive: (id: string) => crud.delete(id) as Promise<Project>,
  restore: (id: string) => api.apiRequest<Project>("POST", `/projects/${encodeURIComponent(id)}/restore`),
  uploadPhoto: (id: string, file: File, purpose?: PhotoPurpose) =>
    api.apiRequest<{ file: string }>("POST", `/projects/${encodeURIComponent(id)}/photos`, file, {
      params: { name: file.name, ...(purpose ? { for: purpose } : {}) },
      headers: { "Content-Type": file.type || "application/octet-stream" },
    }),
  /** Brings a project .json or a .zip (with photos) in as a new couple. progress is 0 to 1. */
  importFile: (file: File, onProgress?: (fraction: number) => void) =>
    api.apiRequest<ImportResult>("POST", "/import", file, {
      timeout: 0,
      headers: { "Content-Type": "application/octet-stream" },
      onUploadProgress: (e) => e.total && onProgress?.(e.loaded / e.total),
    }),
  /** The couple's data as a .json, or with photos as a .zip. progress is 0 to 1 while it arrives. */
  downloadData: (id: string, withPhotos: boolean, onProgress?: (fraction: number) => void) =>
    api.apiRequest<Blob>("GET", `/projects/${encodeURIComponent(id)}/download`, undefined, {
      timeout: 0,
      responseType: "blob",
      params: withPhotos ? { photos: 1 } : {},
      onDownloadProgress: (e) => e.total && onProgress?.(e.loaded / e.total),
    }),
  photoUrl: (id: string, file: string, size?: "preview") =>
    `/api/projects/${encodeURIComponent(id)}/photos/${encodeURIComponent(file)}${size ? `?size=${size}` : ""}`,
};
