import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/services/api/apiError";

const update = vi.fn();
const get = vi.fn();
vi.mock("@/services/api/projects", () => ({ projectsService: { update: (...a: unknown[]) => update(...a), get: (...a: unknown[]) => get(...a) } }));

import { queryKeys } from "./queryKeys";
import { SAVE_TIMEOUT_MS, useSaveProject } from "./useSaveProject";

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
    expect(update.mock.calls[0][1]).toMatchObject({ removedPhotos: ["b.jpg"] });
    act(() => { result.current.save({ lang: "id" }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(800); });
    expect(update.mock.calls[1][1]).toMatchObject({ removedPhotos: [] });
  });

  it("keeps removed photos pending when the save fails", async () => {
    update.mockRejectedValueOnce(new ApiError("down", { status: 500 }));
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.removePhoto("b.jpg"); });
    await act(async () => { await vi.advanceTimersByTimeAsync(800); });
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("down");
    await act(async () => { result.current.retry(); await vi.advanceTimersByTimeAsync(0); });
    expect(update.mock.calls[1][1]).toMatchObject({ removedPhotos: ["b.jpg"] });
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

  it("a save that never answers ends as Not saved after the time limit, and later saves still go", async () => {
    update.mockImplementationOnce(() => new Promise(() => {}));
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.save({ lang: "id" }); });
    let ok: boolean | undefined;
    let done!: Promise<void>;
    act(() => { done = result.current.flush().then((v) => { ok = v; }); });
    expect(result.current.sending).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(SAVE_TIMEOUT_MS); await done; });
    expect(ok).toBe(false);
    expect(result.current.status).toBe("error");
    expect(result.current.error).toMatch(/did not answer/);
    expect(result.current.sending).toBe(false);
    // the request was told to stop
    expect((update.mock.calls[0][1] as { signal: AbortSignal }).signal.aborted).toBe(true);
    await act(async () => { result.current.retry(); await vi.advanceTimersByTimeAsync(0); });
    expect(update).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("saved");
  });

  it("flush resolves only once an edit made while its save was on the way is saved too", async () => {
    let finish!: () => void;
    update.mockImplementationOnce((p) => new Promise((res) => { finish = () => res({ ...p, updatedAt: "t2" }); }));
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.save({ lang: "id" }); });
    let ok: boolean | undefined;
    let done!: Promise<void>;
    act(() => { done = result.current.flush().then((v) => { ok = v; }); });
    act(() => { result.current.save({ lang: "en" }); });
    await act(async () => { finish(); await done; });
    expect(ok).toBe(true);
    expect(update).toHaveBeenCalledTimes(2);
    expect(update.mock.calls[1][0]).toMatchObject({ lang: "en" });
  });

  it("is not stuck after a save finds no project to send", async () => {
    const { result } = renderHook(() => useSaveProject("x"), { wrapper });
    act(() => { result.current.save({ lang: "id" }); });
    qc.removeQueries({ queryKey: queryKeys.project("x") });
    let ok: boolean | undefined;
    await act(async () => { ok = await result.current.flush(); });
    expect(ok).toBe(false);
    qc.setQueryData(queryKeys.project("x"), base);
    act(() => { result.current.save({ lang: "en" }); });
    await act(async () => { ok = await result.current.flush(); });
    expect(ok).toBe(true);
    expect(update).toHaveBeenCalledTimes(1);
  });

  describe("coming back to a couple", () => {
    it("refreshes a cached copy from the server", async () => {
      get.mockResolvedValue({ ...base, updatedAt: "t5", lang: "id" });
      renderHook(() => useSaveProject("x"), { wrapper });
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      expect(get).toHaveBeenCalledWith("x");
      expect(qc.getQueryData(queryKeys.project("x"))).toMatchObject({ updatedAt: "t5", lang: "id" });
    });

    it("keeps edits whose save failed when you leave and come back, and saves them", async () => {
      update.mockRejectedValue(new ApiError("down", { status: 500 }));
      const first = renderHook(() => useSaveProject("x"), { wrapper });
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      act(() => { first.result.current.removePhoto("b.jpg"); });
      act(() => { first.result.current.save({ lang: "en" }); });
      await act(async () => { await vi.advanceTimersByTimeAsync(800); });
      expect(first.result.current.status).toBe("error");
      first.unmount();
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      // the server is back, and still has the copy the edits were made on
      update.mockReset().mockImplementation(async (p) => ({ ...p, updatedAt: "t2" }));
      get.mockResolvedValue({ ...base });
      const again = renderHook(() => useSaveProject("x"), { wrapper });
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      expect(qc.getQueryData(queryKeys.project("x"))).toMatchObject({ lang: "en", photos: ["a.jpg"], updatedAt: "t2" });
      expect(update).toHaveBeenCalledTimes(1);
      expect(update.mock.calls[0][0]).toMatchObject({ lang: "en", updatedAt: "t1" });
      expect(update.mock.calls[0][1]).toMatchObject({ removedPhotos: ["b.jpg"] });
      expect(again.result.current.status).toBe("saved");
      // saved now: a later visit adopts the server's copy again
      again.unmount();
      get.mockResolvedValue({ ...base, updatedAt: "t3", lang: "id" });
      renderHook(() => useSaveProject("x"), { wrapper });
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      expect(qc.getQueryData(queryKeys.project("x"))).toMatchObject({ updatedAt: "t3", lang: "id" });
    });

    it("shows a conflict, keeping the edits, when the server's copy moved on meanwhile", async () => {
      update.mockRejectedValue(new ApiError("down", { status: 500 }));
      const first = renderHook(() => useSaveProject("x"), { wrapper });
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      act(() => { first.result.current.save({ lang: "en" }); });
      await act(async () => { await vi.advanceTimersByTimeAsync(800); });
      first.unmount();
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      update.mockClear();
      const server = { ...base, updatedAt: "t9", lang: "id" };
      get.mockResolvedValue(server);
      const again = renderHook(() => useSaveProject("x"), { wrapper });
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      expect(again.result.current.status).toBe("conflict");
      expect(again.result.current.serverProject).toEqual(server);
      expect(qc.getQueryData(queryKeys.project("x"))).toMatchObject({ lang: "en", updatedAt: "t1" });
      expect(update).not.toHaveBeenCalled();
    });

    it("does not replace a copy that changed while the fresh one was on its way", async () => {
      let answer!: (p: unknown) => void;
      get.mockImplementationOnce(() => new Promise((res) => { answer = res; }));
      renderHook(() => useSaveProject("x"), { wrapper });
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      // for example a save from the previous visit landing now
      qc.setQueryData(queryKeys.project("x"), { ...base, updatedAt: "t2", lang: "en" });
      await act(async () => { answer({ ...base, updatedAt: "t1" }); await vi.advanceTimersByTimeAsync(0); });
      expect(qc.getQueryData(queryKeys.project("x"))).toMatchObject({ updatedAt: "t2", lang: "en" });
    });

    it("keeps an edit made before the fresh copy arrives", async () => {
      let answer!: (p: unknown) => void;
      get.mockImplementationOnce(() => new Promise((res) => { answer = res; }));
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      expect(get).toHaveBeenCalledTimes(1);
      act(() => { result.current.save({ lang: "en" }); });
      await act(async () => { answer({ ...base, updatedAt: "t5" }); await vi.advanceTimersByTimeAsync(0); });
      expect(qc.getQueryData(queryKeys.project("x"))).toMatchObject({ updatedAt: "t1", lang: "en" });
    });
  });

  describe("asks before leaving the couple inside the studio", () => {
    let link: HTMLAnchorElement;
    let followed: ReturnType<typeof vi.fn<(e: Event) => void>>;
    beforeEach(() => {
      link = document.createElement("a");
      link.href = "/couples";
      link.textContent = "Couples";
      document.body.appendChild(link);
      // stands in for the app's own link handling (next/link)
      followed = vi.fn<(e: Event) => void>((e) => e.preventDefault());
      document.body.addEventListener("click", followed);
    });
    afterEach(() => {
      document.body.removeEventListener("click", followed);
      link.remove();
      vi.restoreAllMocks();
    });

    it("lets a link through when nothing is unsaved", () => {
      const confirm = vi.spyOn(window, "confirm");
      renderHook(() => useSaveProject("x"), { wrapper });
      link.click();
      expect(followed).toHaveBeenCalledTimes(1);
      expect(confirm).not.toHaveBeenCalled();
    });

    it("saves a waiting edit first, then follows the link", async () => {
      const confirm = vi.spyOn(window, "confirm");
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      act(() => { result.current.save({ lang: "id" }); });
      await act(async () => { link.click(); await vi.advanceTimersByTimeAsync(0); });
      expect(update).toHaveBeenCalledTimes(1);
      expect(followed).toHaveBeenCalledTimes(1);
      expect(confirm).not.toHaveBeenCalled();
    });

    it("after a failed save, asks before leaving and stays when told to", async () => {
      update.mockRejectedValue(new ApiError("down", { status: 500 }));
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      act(() => { result.current.save({ lang: "id" }); });
      await act(async () => { await vi.advanceTimersByTimeAsync(800); });
      expect(result.current.status).toBe("error");
      await act(async () => { link.click(); await vi.advanceTimersByTimeAsync(0); });
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(followed).not.toHaveBeenCalled();
      confirm.mockReturnValue(true);
      await act(async () => { link.click(); await vi.advanceTimersByTimeAsync(0); });
      expect(followed).toHaveBeenCalledTimes(1);
    });

    it("asks once when the link is clicked twice during a failing save", async () => {
      let fail!: () => void;
      update.mockRejectedValueOnce(new ApiError("down", { status: 500 }));
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      act(() => { result.current.save({ lang: "id" }); });
      await act(async () => { await vi.advanceTimersByTimeAsync(800); });
      update.mockImplementationOnce(() => new Promise((_, rej) => { fail = () => rej(new ApiError("down", { status: 500 })); }));
      act(() => { link.click(); });
      act(() => { link.click(); });
      await act(async () => { fail(); await vi.advanceTimersByTimeAsync(0); });
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(followed).not.toHaveBeenCalled();
    });

    it("does not ask for a link that stays on this page", async () => {
      update.mockRejectedValue(new ApiError("down", { status: 500 }));
      const confirm = vi.spyOn(window, "confirm");
      link.href = `${window.location.pathname}?tab=photos`;
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      act(() => { result.current.save({ lang: "id" }); });
      await act(async () => { await vi.advanceTimersByTimeAsync(800); });
      link.click();
      expect(followed).toHaveBeenCalledTimes(1);
      expect(confirm).not.toHaveBeenCalled();
    });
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

  describe("leaving with an edit waiting", () => {
    const hide = (state: "hidden" | "visible") => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    afterEach(() => hide("visible"));

    it("sends the waiting edit at once, with keepalive, when the page is hidden", async () => {
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      act(() => { result.current.save({ lang: "id" }); });
      await act(async () => { hide("hidden"); await vi.advanceTimersByTimeAsync(0); });
      expect(update).toHaveBeenCalledTimes(1);
      expect(update.mock.calls[0][0]).toMatchObject({ lang: "id" });
      expect(update.mock.calls[0][1]).toMatchObject({ keepalive: true });
      expect(result.current.status).toBe("saved");
    });

    it("sends it on pagehide too, and sends nothing when nothing waits", async () => {
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      await act(async () => { window.dispatchEvent(new Event("pagehide")); await vi.advanceTimersByTimeAsync(0); });
      expect(update).not.toHaveBeenCalled();
      act(() => { result.current.save({ lang: "id" }); });
      await act(async () => { window.dispatchEvent(new Event("pagehide")); await vi.advanceTimersByTimeAsync(0); });
      expect(update).toHaveBeenCalledTimes(1);
      expect(update.mock.calls[0][1]).toMatchObject({ keepalive: true });
    });

    it("an edit made while a save is on its way is sent with keepalive as soon as that save lands", async () => {
      let finish!: () => void;
      update.mockImplementationOnce((p) => new Promise((res) => { finish = () => res({ ...p, updatedAt: "t2" }); }));
      const { result } = renderHook(() => useSaveProject("x"), { wrapper });
      act(() => { result.current.save({ lang: "id" }); });
      act(() => { void result.current.flush(); });
      expect(update).toHaveBeenCalledTimes(1);
      act(() => { result.current.save({ rsvpBy: "2027-01-01" }); });
      await act(async () => { hide("hidden"); await vi.advanceTimersByTimeAsync(0); });
      await act(async () => { finish(); await vi.advanceTimersByTimeAsync(0); });
      expect(update).toHaveBeenCalledTimes(2);
      expect(update.mock.calls[1][0]).toMatchObject({ rsvpBy: "2027-01-01", updatedAt: "t2" });
      expect(update.mock.calls[1][1]).toMatchObject({ keepalive: true });
    });

    it("sends a waiting edit when the page unmounts", async () => {
      const { result, unmount } = renderHook(() => useSaveProject("x"), { wrapper });
      act(() => { result.current.save({ lang: "id" }); });
      expect(update).not.toHaveBeenCalled();
      await act(async () => { unmount(); await vi.advanceTimersByTimeAsync(0); });
      expect(update).toHaveBeenCalledTimes(1);
      expect(update.mock.calls[0][0]).toMatchObject({ lang: "id" });
    });
  });
});
