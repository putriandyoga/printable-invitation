"use client";

import { useQuery } from "@tanstack/react-query";
import { projectsService } from "@/services/api/projects";
import { queryKeys } from "./queryKeys";

// staleTime Infinity: the cache holds the editor's working copy; useSaveProject keeps it current.
export function useProject(id: string) {
  return useQuery({ queryKey: queryKeys.project(id), queryFn: () => projectsService.get(id), staleTime: Infinity, refetchOnMount: false });
}
