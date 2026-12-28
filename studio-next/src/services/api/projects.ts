import { createCrudService } from "@/services/core/createCrudService";
import type { DuplicateInput, NewProjectInput, PhotoPurpose, Project, ProjectSummary } from "@/services/types/project";
import { api } from "./apiClient";

const crud = createCrudService<Project, ProjectSummary>("/projects", { api });

export const projectsService = {
  list: (opts: { archived?: boolean } = {}) => crud.getAll(opts.archived ? "?archived=1" : ""),
  get: (id: string) => crud.getDetail(id),
  create: (input: NewProjectInput) => crud.create(input),
  // The body is the whole project (with the updatedAt the editor loaded) plus the photos it deleted.
  update: (project: Project, { removedPhotos = [] }: { removedPhotos?: string[] } = {}) =>
    crud.update(project.id, { ...project, removedPhotos }),
  duplicate: (id: string, input: DuplicateInput = {}) => api.apiRequest<Project>("POST", `/projects/${encodeURIComponent(id)}/duplicate`, input),
  archive: (id: string) => crud.delete(id) as Promise<Project>,
  restore: (id: string) => api.apiRequest<Project>("POST", `/projects/${encodeURIComponent(id)}/restore`),
  uploadPhoto: (id: string, file: File, purpose?: PhotoPurpose) =>
    api.apiRequest<{ file: string }>("POST", `/projects/${encodeURIComponent(id)}/photos`, file, {
      params: { name: file.name, ...(purpose ? { for: purpose } : {}) },
      headers: { "Content-Type": file.type || "application/octet-stream" },
    }),
  removePhoto: (id: string, file: string) =>
    api.apiRequest<Project>("DELETE", `/projects/${encodeURIComponent(id)}/photos/${encodeURIComponent(file)}`),
  photoUrl: (id: string, file: string, size?: "preview") =>
    `/api/projects/${encodeURIComponent(id)}/photos/${encodeURIComponent(file)}${size ? `?size=${size}` : ""}`,
};
