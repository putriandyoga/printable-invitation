// @vitest-environment node
import { describe, expect, test } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { allowedHosts, guardApi } from "./apiGuard";
import { isCrossSite } from "./isCrossSite";

const req = (method: string, headers: Record<string, string> = {}) =>
  new Request("http://localhost:3000/api/projects", { method, headers: { host: "localhost:3000", ...headers } });
const env = (o: Record<string, string> = {}) => ({ PORT: "3000", ...o });

describe("isCrossSite", () => {
  test("GET and HEAD never count", () => {
    expect(isCrossSite(req("GET", { origin: "https://evil.example" }))).toBe(false);
    expect(isCrossSite(req("HEAD", { "sec-fetch-site": "cross-site" }))).toBe(false);
  });
  test("Sec-Fetch-Site decides when present", () => {
    expect(isCrossSite(req("POST", { "sec-fetch-site": "same-origin" }))).toBe(false);
    expect(isCrossSite(req("POST", { "sec-fetch-site": "none" }))).toBe(false);
    expect(isCrossSite(req("POST", { "sec-fetch-site": "same-site" }))).toBe(true);
    expect(isCrossSite(req("DELETE", { "sec-fetch-site": "cross-site" }))).toBe(true);
  });
  test("falls back to Origin against Host", () => {
    expect(isCrossSite(req("POST"))).toBe(false);
    expect(isCrossSite(req("POST", { origin: "http://localhost:3000" }))).toBe(false);
    expect(isCrossSite(req("POST", { origin: "https://evil.example" }))).toBe(true);
    expect(isCrossSite(req("POST", { origin: "not a url" }))).toBe(true);
  });
});

describe("guardApi", () => {
  test("a POST with a foreign Origin is 403 forbidden", async () => {
    const r = guardApi(req("POST", { origin: "https://evil.example" }), env())!;
    expect(r.status).toBe(403);
    expect(await r.json()).toMatchObject({ code: "forbidden", error: expect.any(String) });
  });
  test("a GET with a foreign Host is 403", () => {
    expect(guardApi(req("GET", { host: "evil.example" }), env())?.status).toBe(403);
    expect(guardApi(req("GET", { host: "localhost:4000" }), env())?.status).toBe(403);
  });
  test("a same-origin POST and the loopback hosts pass", () => {
    expect(guardApi(req("POST", { origin: "http://localhost:3000", "sec-fetch-site": "same-origin" }), env())).toBeNull();
    for (const host of ["127.0.0.1:3000", "[::1]:3000"]) expect(guardApi(req("GET", { host }), env())).toBeNull();
  });
  test("the port follows PORT", () => {
    expect(guardApi(req("GET", { host: "localhost:4000" }), env({ PORT: "4000" }))).toBeNull();
  });
  test("ALLOWED_HOSTS extends the list", () => {
    const e = env({ ALLOWED_HOSTS: "studio.example.com, other.example:8080" });
    expect(allowedHosts(e).has("other.example:8080")).toBe(true);
    expect(guardApi(req("GET", { host: "studio.example.com" }), e)).toBeNull();
    expect(guardApi(req("POST", { host: "studio.example.com", origin: "https://studio.example.com" }), e)).toBeNull();
    expect(guardApi(req("GET", { host: "evil.example" }), e)?.status).toBe(403);
  });
  test("X-Forwarded-Host counts only with TRUST_PROXY=1", () => {
    const h = { "x-forwarded-host": "evil.example" };
    expect(guardApi(req("GET", h), env())).toBeNull();
    expect(guardApi(req("GET", h), env({ TRUST_PROXY: "1" }))?.status).toBe(403);
    const ok = { "x-forwarded-host": "studio.example.com" };
    expect(guardApi(req("GET", ok), env({ TRUST_PROXY: "1", ALLOWED_HOSTS: "studio.example.com", PORT: "3000" }))).toBeNull();
  });
  test("an untrusted X-Forwarded-Host can't fake the Origin match", () => {
    expect(guardApi(req("POST", { origin: "https://evil.example", "x-forwarded-host": "evil.example" }), env())?.status).toBe(403);
  });
});

describe("proxy", () => {
  test("blocks a foreign request and lets a same-origin one go on", () => {
    const bad = new NextRequest("http://localhost:3000/api/projects", { method: "POST", headers: { host: "localhost:3000", origin: "https://evil.example" } });
    expect(proxy(bad).status).toBe(403);
    const good = new NextRequest("http://localhost:3000/api/projects", { method: "POST", headers: { host: "localhost:3000", origin: "http://localhost:3000" } });
    expect(proxy(good).status).toBe(200);
  });
});
