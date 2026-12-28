"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { exportsService, settingsService } from "@/services/api/exports";
import type { ExportRequest } from "@/services/types/export";
import { queryKeys } from "./queryKeys";

export function useSettings() {
  return useQuery({ queryKey: queryKeys.settings, queryFn: settingsService.get, staleTime: 60 * 1000 });
}

export function useExportFiles(id: string) {
  return useQuery({ queryKey: queryKeys.exports(id), queryFn: () => exportsService.files(id) });
}

/** Runs an export; the files list reloads when it is done (or failed). */
export function useRunExport(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ExportRequest) => exportsService.run(id, input),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.exports(id) }),
  });
}

export function useRevealFile(id: string) {
  return useMutation({ mutationFn: (name: string) => exportsService.reveal(id, name) });
}
