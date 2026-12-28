import type { PublicTheme } from "@/services/types/theme";
import { api } from "./apiClient";

export const themesService = {
  list: () => api.apiRequest<PublicTheme[]>("GET", "/themes"),
};
