"use client";

import { useQuery } from "@tanstack/react-query";
import { themesService } from "@/services/api/themes";
import { queryKeys } from "./queryKeys";

export function useThemes() {
  return useQuery({ queryKey: queryKeys.themes, queryFn: themesService.list, staleTime: Infinity });
}
