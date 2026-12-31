// @vitest-environment node
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { MAX_UPLOAD } from "./archive";
import { MAX_PHOTO } from "./photos";
import { MAX_JSON, readBody } from "./respond";

// Next buffers a request body that passes through the proxy (src/proxy.ts) and silently cuts it at
// experimental.proxyClientMaxBodySize (10 MB by default), so that limit must be above every cap.
const UNITS: Record<string, number> = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 };
const bytesOf = (v: unknown) => {
  if (typeof v === "number") return v;
  const m = /^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)$/i.exec(String(v));
  return m ? Number(m[1]) * UNITS[m[2].toLowerCase()] : 10 * 1024 ** 2;
};

describe("request body limits", () => {
  it("the proxy keeps whole bodies up to above the largest upload", () => {
    const limit = bytesOf(nextConfig.experimental?.proxyClientMaxBodySize);
    for (const cap of [MAX_UPLOAD, MAX_PHOTO, MAX_JSON]) expect(limit).toBeGreaterThan(cap);
  });

  it("refuses a body shorter than its Content-Length (cut off on the way), never passing it on", async () => {
    const req = new Request("http://localhost/x", { method: "POST", headers: { "Content-Length": "100" }, body: "x".repeat(40) });
    // undici keeps the stated length out of a Request it builds itself, so the check reads it from here
    Object.defineProperty(req, "headers", { value: new Headers({ "Content-Length": "100" }) });
    await expect(readBody(req, 1000, "too big")).rejects.toMatchObject({ code: "invalid", message: expect.stringMatching(/arrived incomplete/) });
  });

  it("takes a whole body whose length matches", async () => {
    const req = new Request("http://localhost/x", { method: "POST", body: "x".repeat(40) });
    Object.defineProperty(req, "headers", { value: new Headers({ "Content-Length": "40" }) });
    expect((await readBody(req, 1000, "too big")).length).toBe(40);
  });
});
