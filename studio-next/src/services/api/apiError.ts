import axios from "axios";

// The studio API answers errors as `{ error, code }` (see src/server/respond.ts).
export class ApiError extends Error {
  status?: number;
  code?: string;

  constructor(message: string, options: { status?: number; code?: string } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
  }

  get isConflict() {
    return this.status === 409 || this.code === "conflict";
  }
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: unknown; code?: unknown } | undefined;
    const message = typeof data?.error === "string" ? data.error : error.response ? "Something went wrong on the server." : "Can't reach the studio. Is it running?";
    return new ApiError(message, { status: error.response?.status, code: typeof data?.code === "string" ? data.code : undefined });
  }
  return new ApiError(error instanceof Error ? error.message : "Something went wrong.");
}
