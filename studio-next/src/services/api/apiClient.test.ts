import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import { describe, expect, it } from "vitest";
import { ApiError } from "./apiError";
import { apiRequest } from "./apiClient";

// An adapter stands in for the network: it records the request and answers as told.
const answer = (status: number, data: unknown, seen: InternalAxiosRequestConfig[] = []): AxiosAdapter => async (config) => {
  seen.push(config);
  const res = { data, status, statusText: "", headers: {}, config };
  if (status >= 400) throw new AxiosError("failed", String(status), config, null, res);
  return res;
};

describe("apiRequest", () => {
  it("sends to /api with the method and body, and returns the answer's data", async () => {
    const seen: InternalAxiosRequestConfig[] = [];
    const out = await apiRequest<{ ok: boolean }>("PUT", "/projects/x", { id: "x" }, { adapter: answer(200, { ok: true }, seen) });
    expect(out).toEqual({ ok: true });
    expect(seen[0]).toMatchObject({ baseURL: "/api", url: "/projects/x", method: "put" });
    expect(JSON.parse(seen[0].data)).toEqual({ id: "x" });
    expect(seen[0].headers.Accept).toBe("application/json");
  });

  it("turns the studio's {error, code} answer into an ApiError with the status", async () => {
    const err = await apiRequest("PUT", "/projects/x", {}, { adapter: answer(409, { error: "Changed in another window", code: "conflict" }) }).catch((e: ApiError) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ message: "Changed in another window", status: 409, code: "conflict" });
    expect((err as ApiError).isConflict).toBe(true);
  });

  it("says so plainly when the server answers without a message, or not at all", async () => {
    const bare = await apiRequest("GET", "/x", undefined, { adapter: answer(500, "<html>") }).catch((e) => e);
    expect(bare).toMatchObject({ message: "Something went wrong on the server.", status: 500 });
    const down = await apiRequest("GET", "/x", undefined, { adapter: async (config) => { throw new AxiosError("Network Error", "ERR_NETWORK", config); } }).catch((e) => e);
    expect(down).toMatchObject({ message: "Can't reach the studio. Is it running?", status: undefined });
  });
});
