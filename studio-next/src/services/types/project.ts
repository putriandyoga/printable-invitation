import type { Project } from "@/themes/types";
import type { ProjectSummary } from "@/server/projects";

export type { Project, ProjectSummary };
export type { BrokenProject } from "@/server/projects";

export type NewProjectInput = { themeId: string; bride?: string; groom?: string; lang?: "en" | "id" };
export type DuplicateInput = { bride?: string; groom?: string };
export type PhotoPurpose = "qr" | "map";
export type PhotoMeta = Record<string, { role: "prewedding" | "other" }>;
export type ImportResult = {
  project: Project;
  /** Couple photos the file listed but did not carry. */
  missingPhotos: string[];
  /** QR codes and venue maps the events name but the file did not carry. */
  missingImages: string[];
};
