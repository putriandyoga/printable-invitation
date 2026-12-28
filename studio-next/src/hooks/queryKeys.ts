export const queryKeys = {
  projects: (archived = false) => ["projects", { archived }] as const,
  project: (id: string) => ["project", id] as const,
  themes: ["themes"] as const,
  exports: (id: string) => ["exports", id] as const,
  settings: ["settings"] as const,
};
