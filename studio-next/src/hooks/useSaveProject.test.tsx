import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/services/api/apiError";

const update = vi.fn();
const get = vi.fn();
vi.mock("@/services/api/projects", () => ({ projectsService: { update: (...a: unknown[]) => update(...a), get: (...a: unknown[]) => get(...a) } }));

import { queryKeys } from "./queryKeys";
import { useSaveProject } from "./useSaveProject";

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
const base = { id: "x", updatedAt: "t1", photos: ["a.jpg", "b.jpg"], photoMeta: { "a.jpg": { role: "prewedding" } }, couple: { bride: { short: "A" } } };

beforeEach(() => {
  vi.useFakeTimers();
  update.mockReset().mockImplementation(async (p) => ({ ...p, updatedAt: "t2" }));
  get.mockReset();
  qc = new QueryClient();
  qc.setQueryData(queryKeys.project("x"), base);
});
afterEach(() => vi.useRealTimers());

describe("useSaveProject", () => {
  it("coalesces three saves within 800 ms into one PUT with the last updatedAt", async () => {
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.save({ lang: "id" }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    act(() => { result.current.save({ rsvpBy: "2027-01-01" }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    act(() => { result.current.save({ texts: { a: "b" } }); });
    expect(update).not.toHaveBeenCalled();
    // waiting for the autosave is not "Saved"
    expect(result.current.status).toBe("saving");
    await act(async () => { await vi.advanceTimersByTimeAsync(800); });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0]).toMatchObject({ id: "x", updatedAt: "t1", lang: "id", rsvpBy: "2027-01-01", texts: { a: "b" } });
    expect(result.current.status).toBe("saved");
    expect((qc.getQueryData(queryKeys.project("x")) as { updatedAt: string }).updatedAt).toBe("t2");
  });

  it("sending is true only while the request is in flight, not while an edit waits", async () => {
    let finish!: () => void;
    update.mockImplementationOnce((p) => new Promise((res) => { finish = () => res({ ...p, updatedAt: "t2" }); }));
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.save({ lang: "id" }); });
    expect(result.current.status).toBe("saving");
    expect(result.current.sending).toBe(false);
    act(() => { void result.current.flush(); });
    expect(update).toHaveBeenCalledTimes(1);
    expect(result.current.sending).toBe(true);
    await act(async () => { finish(); await vi.advanceTimersByTimeAsync(0); });
    expect(result.current.sending).toBe(false);
    expect(result.current.status).toBe("saved");
  });

  it("sends removed photos with the next save, then clears them", async () => {
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.removePhoto("b.jpg"); });
    await act(async () => { await vi.advanceTimersByTimeAsync(800); });
    expect(update.mock.calls[0][0].photos).toEqual(["a.jpg"]);
    expect(update.mock.calls[0][1]).toEqual({ removedPhotos: ["b.jpg"] });
    act(() => { result.current.save({ lang: "id" }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(800); });
    expect(update.mock.calls[1][1]).toEqual({ removedPhotos: [] });
  });

  it("keeps removed photos pending when the save fails", async () => {
    update.mockRejectedValueOnce(new ApiError("down", { status: 500 }));
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.removePhoto("b.jpg"); });
    await act(async () => { await vi.advanceTimersByTimeAsync(800); });
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("down");
    await act(async () => { result.current.retry(); await vi.advanceTimersByTimeAsync(0); });
    expect(update.mock.calls[1][1]).toEqual({ removedPhotos: ["b.jpg"] });
    expect(result.current.status).toBe("saved");
  });

  it("goes to conflict on a 409, exposes the server project and reloads it", async () => {
    update.mockRejectedValueOnce(new ApiError("changed elsewhere", { status: 409, code: "conflict" }));
    const server = { ...base, updatedAt: "t9", lang: "id" };
    get.mockResolvedValue(server);
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.save({ lang: "en" }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(800); });
    expect(result.current.status).toBe("conflict");
    expect(result.current.serverProject).toEqual(server);
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(update).toHaveBeenCalledTimes(1);
    await act(async () => { await result.current.reload(); });
    expect(result.current.status).toBe("idle");
    expect(qc.getQueryData(queryKeys.project("x"))).toEqual(server);
  });

  it("flush resolves true when nothing waits or the save lands, false on an error or a conflict", async () => {
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    let ok: boolean | undefined;
    await act(async () => { ok = await result.current.flush(); });
    expect(ok).toBe(true);
    expect(update).not.toHaveBeenCalled();
    act(() => { result.current.save({ lang: "id" }); });
    await act(async () => { ok = await result.current.flush(); });
    expect(ok).toBe(true);
    update.mockRejectedValueOnce(new ApiError("down", { status: 500 }));
    act(() => { result.current.save({ lang: "en" }); });
    await act(async () => { ok = await result.current.flush(); });
    expect(ok).toBe(false);
    expect(result.current.status).toBe("error");
    update.mockRejectedValueOnce(new ApiError("changed elsewhere", { status: 409, code: "conflict" }));
    get.mockResolvedValue({ ...base, updatedAt: "t9" });
    await act(async () => { ok = await result.current.flush(); });
    expect(ok).toBe(false);
    expect(result.current.status).toBe("conflict");
    // still blocked: a later flush doesn't send and doesn't claim success
    await act(async () => { ok = await result.current.flush(); });
    expect(ok).toBe(false);
    expect(update).toHaveBeenCalledTimes(3);
  });

  it("flush during a save on its way waits for it, then sends the newer edit", async () => {
    let finish!: () => void;
    update.mockImplementationOnce((p) => new Promise((res) => { finish = () => res({ ...p, updatedAt: "t2" }); }));
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.save({ lang: "id" }); });
    act(() => { void result.current.flush(); });
    act(() => { result.current.save({ lang: "en" }); });
    let ok: boolean | undefined;
    let done!: Promise<void>;
    act(() => { done = result.current.flush().then((v) => { ok = v; }); });
    expect(ok).toBeUndefined();
    await act(async () => { finish(); await done; });
    expect(ok).toBe(true);
    expect(update).toHaveBeenCalledTimes(2);
    expect(update.mock.calls[1][0]).toMatchObject({ lang: "en", updatedAt: "t2" });
  });

  describe("asks before the tab closes", () => {
    const unload = () => {
      const e = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    const guards = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.filter((c) => c[0] === "beforeunload").length;

    it("installs the guard only while an edit waits or is being sent, and removes it once saved", async () => {
      const add = vi.spyOn(window, "addEventListener");
      const remove = vi.spyOn(window, "removeEventListener");
      let finish!: () => void;
      update.mockImplementationOnce((p) => new Promise((res) => { finish = () => res({ ...p, updatedAt: "t2" }); }));
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      expect(guards(add)).toBe(0);
      expect(unload()).toBe(false);
      act(() => { result.current.save({ lang: "id" }); });
      expect(guards(add)).toBe(1);
      expect(unload()).toBe(true); // the edit is waiting
      await act(async () => { await vi.advanceTimersByTimeAsync(800); });
      expect(result.current.sending).toBe(true);
      expect(unload()).toBe(true); // the save is on its way
      await act(async () => { finish(); await vi.advanceTimersByTimeAsync(0); });
      expect(result.current.status).toBe("saved");
      expect(guards(remove)).toBe(guards(add));
      expect(unload()).toBe(false);
      add.mockRestore();
      remove.mockRestore();
    });

    it("keeps asking after a failed save until a retry lands", async () => {
      update.mockRejectedValueOnce(new ApiError("down", { status: 500 }));
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      act(() => { result.current.save({ lang: "id" }); });
      await act(async () => { await vi.advanceTimersByTimeAsync(800); });
      expect(result.current.status).toBe("error");
      expect(unload()).toBe(true);
      await act(async () => { result.current.retry(); await vi.advanceTimersByTimeAsync(0); });
      expect(result.current.status).toBe("saved");
      expect(unload()).toBe(false);
    });

    it("removes the guard when the page unmounts", () => {
      const remove = vi.spyOn(window, "removeEventListener");
      const { result, unmount } = renderHook(() => useSaveProject("x"), { wrapper });
      act(() => { result.current.save({ lang: "id" }); });
      unmount();
      expect(guards(remove)).toBe(1);
      remove.mockRestore();
    });
  });
});
