import type { Project } from "@/themes/types";
import type { ProjectSummary } from "@/server/projects";

export type { Project, ProjectSummary };
export type { BrokenProject } from "@/server/projects";

export type NewProjectInput = { themeId: string; bride?: string; groom?: string; lang?: "en" | "id" };
export type DuplicateInput = { bride?: string; groom?: string };
export type PhotoPurpose = "qr" | "map";
export type PhotoMeta = Record<string, { role: "prewedding" | "other" }>;
export type ImportResult = { project: Project; missingPhotos: string[] };
