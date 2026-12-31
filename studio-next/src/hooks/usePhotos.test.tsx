import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn();
const uploadPhoto = vi.fn();
vi.mock("@/services/api/projects", () => ({
  projectsService: {
    update: (...a: unknown[]) => update(...a),
    get: vi.fn(),
    uploadPhoto: (...a: unknown[]) => uploadPhoto(...a),
    photoUrl: (id: string, f: string) => `/api/projects/${id}/photos/${f}`,
  },
}));

import { queryKeys } from "./queryKeys";
import { usePhotos } from "./usePhotos";
import { useSaveProject } from "./useSaveProject";

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
const both = () => renderHook(() => ({ photos: usePhotos("x"), saver: useSaveProject("x") }), { wrapper }).result;

beforeEach(() => {
  update.mockReset().mockImplementation(async (p) => ({ ...p, updatedAt: "t2" }));
  uploadPhoto.mockReset();
  qc = new QueryClient();
  qc.setQueryData(queryKeys.project("x"), { id: "x", updatedAt: "t1", photos: ["a.jpg"], photoMeta: { "a.jpg": { role: "other" } } });
});

describe("an upload, then a save", () => {
  it("the next save carries the uploaded photo, as a pre-wedding photo, after the ones before it", async () => {
    uploadPhoto.mockResolvedValue({ file: "b.jpg" });
    const result = both();
    await act(async () => { await result.current.photos.upload.mutateAsync({ file: new File(["x"], "b.jpg") }); });
    act(() => { result.current.saver.save({ lang: "id" }); });
    await act(async () => { await result.current.saver.flush(); });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0]).toMatchObject({ lang: "id", photos: ["a.jpg", "b.jpg"], photoMeta: { "a.jpg": { role: "other" }, "b.jpg": { role: "prewedding" } } });
  });

  it("a QR or map upload is not added to the photos", async () => {
    uploadPhoto.mockResolvedValue({ file: "qr.png" });
    const result = both();
    await act(async () => { await result.current.photos.upload.mutateAsync({ file: new File(["x"], "qr.png"), purpose: "qr" }); });
    act(() => { result.current.saver.save({ lang: "id" }); });
    await act(async () => { await result.current.saver.flush(); });
    expect(update.mock.calls[0][0].photos).toEqual(["a.jpg"]);
  });

  it("an upload that lands while an edit waits is kept in that edit's save", async () => {
    uploadPhoto.mockResolvedValue({ file: "b.jpg" });
    const result = both();
    act(() => { result.current.saver.save({ lang: "id" }); });
    await act(async () => { await result.current.photos.upload.mutateAsync({ file: new File(["x"], "b.jpg") }); });
    await act(async () => { await result.current.saver.flush(); });
    expect(update.mock.calls[0][0]).toMatchObject({ lang: "id", photos: ["a.jpg", "b.jpg"] });
  });
});
