import { beforeEach, describe, expect, it, vi } from "vitest";

const apiRequest = vi.fn();
vi.mock("./apiClient", () => ({ api: { apiRequest: (...a: unknown[]) => apiRequest(...a) } }));

import { projectsService } from "./projects";
import { themesService } from "./themes";

beforeEach(() => {
  apiRequest.mockReset().mockResolvedValue({});
});

describe("projectsService", () => {
  it("update PUTs the project with removedPhotos", async () => {
    const project = { id: "x", updatedAt: "t1" };
    await projectsService.update(project, { removedPhotos: ["a.jpg"] });
    expect(apiRequest).toHaveBeenCalledWith("PUT", "/projects/x", { id: "x", updatedAt: "t1", removedPhotos: ["a.jpg"] }, undefined);
  });

  it("update passes a signal on so a save can be stopped", async () => {
    const signal = new AbortController().signal;
    await projectsService.update({ id: "x" }, { signal });
    expect(apiRequest).toHaveBeenCalledWith("PUT", "/projects/x", { id: "x", removedPhotos: [] }, { signal });
  });

  it("update with keepalive sends a request that can outlive the page, unless the body is too big for one", async () => {
    await projectsService.update({ id: "x" }, { keepalive: true });
    expect(apiRequest).toHaveBeenLastCalledWith("PUT", "/projects/x", { id: "x", removedPhotos: [] }, { adapter: "fetch", fetchOptions: { keepalive: true } });
    // browsers refuse a keepalive body over 64 KB: a big project goes as a normal request
    const big = { id: "x", texts: { a: "x".repeat(70 * 1024) } };
    await projectsService.update(big, { keepalive: true });
    expect(apiRequest).toHaveBeenLastCalledWith("PUT", "/projects/x", { ...big, removedPhotos: [] }, undefined);
  });

  it("update defaults removedPhotos to an empty list", async () => {
    await projectsService.update({ id: "x" });
    expect(apiRequest).toHaveBeenCalledWith("PUT", "/projects/x", { id: "x", removedPhotos: [] }, undefined);
  });

  it("list, get, create, archive, duplicate use the routes", async () => {
    await projectsService.list();
    await projectsService.list({ archived: true });
    await projectsService.get("a b");
    await projectsService.create({ themeId: "sunflower", bride: "A" });
    await projectsService.archive("x");
    await projectsService.duplicate("x", { bride: "B" });
    expect(apiRequest.mock.calls.map((c) => c.slice(0, 2))).toEqual([
      ["GET", "/projects"], ["GET", "/projects?archived=1"], ["GET", "/projects/a%20b"],
      ["POST", "/projects"], ["DELETE", "/projects/x"], ["POST", "/projects/x/duplicate"],
    ]);
  });

  it("uploads raw bytes with the name and purpose", async () => {
    const file = new File(["x"], "pic one.jpg", { type: "image/jpeg" });
    await projectsService.uploadPhoto("x", file, "qr");
    expect(apiRequest).toHaveBeenCalledWith("POST", "/projects/x/photos", file, expect.objectContaining({ params: { name: "pic one.jpg", for: "qr" } }));
    expect(projectsService.photoUrl("x", "a.jpg", "preview")).toBe("/api/projects/x/photos/a.jpg?size=preview");
  });
});

describe("themesService", () => {
  it("lists themes", async () => {
    await themesService.list();
    expect(apiRequest).toHaveBeenCalledWith("GET", "/themes");
  });
});
