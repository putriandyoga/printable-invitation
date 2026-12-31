import type { AxiosRequestConfig } from "axios";
import type { ApiClient } from "@/services/api/apiClient";

type CrudOptions = { api: ApiClient; updateMethod?: "PUT" | "PATCH" };

// The same shape as cmhb-hris, without pagination, ETags or form data: the studio lists whole
// collections and the project carries its own `updatedAt` for conflict checks.
export function createCrudService<T, Summary = T>(basePath: string, { api, updateMethod = "PUT" }: CrudOptions) {
  const resourcePath = (id: string) => `${basePath}/${encodeURIComponent(id)}`;
  return {
    getAll: (query = "") => api.apiRequest<Summary[]>("GET", `${basePath}${query}`),
    getDetail: (id: string) => api.apiRequest<T>("GET", resourcePath(id)),
    create: (payload: unknown) => api.apiRequest<T>("POST", basePath, payload),
    update: (id: string, payload: unknown, config?: AxiosRequestConfig) => api.apiRequest<T>(updateMethod, resourcePath(id), payload, config),
    delete: (id: string) => api.apiRequest<unknown>("DELETE", resourcePath(id)),
  };
}
