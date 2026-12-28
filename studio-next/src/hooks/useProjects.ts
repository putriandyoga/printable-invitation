"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { projectsService } from "@/services/api/projects";
import type { DuplicateInput, NewProjectInput } from "@/services/types/project";
import { queryKeys } from "./queryKeys";

export function useProjects(opts: { archived?: boolean } = {}) {
  return useQuery({ queryKey: queryKeys.projects(!!opts.archived), queryFn: () => projectsService.list(opts), placeholderData: keepPreviousData });
}

export function useProjectActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["projects"] });
  return {
    create: useMutation({ mutationFn: (input: NewProjectInput) => projectsService.create(input), onSuccess: refresh }),
    duplicate: useMutation({
      mutationFn: ({ id, ...input }: DuplicateInput & { id: string }) => projectsService.duplicate(id, input),
      onSuccess: refresh,
    }),
    restore: useMutation({ mutationFn: (id: string) => projectsService.restore(id), onSuccess: refresh }),
    archive: useMutation({ mutationFn: (id: string) => projectsService.archive(id), onSuccess: refresh }),
  };
}
