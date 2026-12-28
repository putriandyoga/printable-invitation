import type { ExportFile, ExportRequest, ExportResponse, StudioSettings } from "@/services/types/export";
import { api } from "./apiClient";

const base = (id: string) => `/projects/${encodeURIComponent(id)}`;

export const exportsService = {
  /** Exports the pieces (every ticked one when pieces is left out). Can take minutes. */
  run: (id: string, input: ExportRequest) => api.apiRequest<ExportResponse>("POST", `${base(id)}/export`, input, { timeout: 0 }),
  files: (id: string) => api.apiRequest<{ files: ExportFile[] }>("GET", `${base(id)}/files`).then((r) => r.files),
  /** Shows the file in the computer's file manager (only on the studio's own computer). */
  reveal: (id: string, name: string) => api.apiRequest<{ ok: true }>("POST", `${base(id)}/reveal`, { file: `exports/${name}` }),
  /** The address of a PDF: opens in the browser, or saves with download. */
  fileUrl: (id: string, name: string, { download = false }: { download?: boolean } = {}) =>
    `/api${base(id)}/files/${encodeURIComponent(name)}${download ? "?download=1" : ""}`,
};

export const settingsService = {
  get: () => api.apiRequest<StudioSettings>("GET", "/settings"),
};
