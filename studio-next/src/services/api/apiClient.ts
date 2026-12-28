import axios, { type AxiosRequestConfig, type Method } from "axios";
import { normalizeApiError } from "./apiError";

const http = axios.create({ baseURL: "/api", headers: { Accept: "application/json" } });

// One request helper, as in cmhb-hris, without the auth refresh: this studio has no login.
export async function apiRequest<T = unknown>(method: Method, url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  try {
    return (await http.request<T>({ ...config, method, url, data })).data;
  } catch (e) {
    throw normalizeApiError(e);
  }
}

export type ApiClient = { apiRequest: typeof apiRequest };
export const api: ApiClient = { apiRequest };
