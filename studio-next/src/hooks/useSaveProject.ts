"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { projectsService } from "@/services/api/projects";
import { ApiError, normalizeApiError } from "@/services/api/apiError";
import type { Project } from "@/services/types/project";
import { queryKeys } from "./queryKeys";

export type SaveStatus = "idle" | "saving" | "saved" | "conflict" | "error";
export const AUTOSAVE_MS = 800;
/** A save that has not answered after this long is stopped and shown as "Not saved". */
export const SAVE_TIMEOUT_MS = 20_000;
const TIMEOUT_MESSAGE = "The studio did not answer in time.";
const LEAVE_QUESTION = "Your latest edits are not saved. Leave this couple anyway? They will be lost.";

// Debounced autosave. `save(patch)` merges the patch into the cached project at once (the UI
// stays live) and sends the whole project, with the updatedAt it last loaded, after 800 ms of
// quiet. Deleted photos wait in a pending list that rides on the next save and is cleared once
// that save succeeds. A 409 stops saving, fetches the server's copy into `serverProject` and
// sets status "conflict" until `reload()` adopts it. Status "saving" means an edit is waiting or
// being sent; `sending` is true only while the request is in flight. `flush()` resolves true when
// nothing is left unsaved (nothing waited, or the save landed) and false on a conflict or error,
// so a caller that needs the saved copy (the export) can stop. A save with no answer after
// SAVE_TIMEOUT_MS is stopped and ends as an error. While an edit waits, a save is on its way or
// the last save failed, closing or reloading the tab asks first, and a link to another page of
// the studio saves first and asks only if that save fails. Opening the couple again refreshes
// the cached copy from the server, unless an edit has started meanwhile.
export function useSaveProject(id: string) {
  const qc = useQueryClient();
  const key = useMemo(() => queryKeys.project(id), [id]);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [serverProject, setServerProject] = useState<Project | null>(null);
  // A request is on its way. Status "saving" also covers an edit still waiting for the autosave;
  // "Save now" stays usable then and is disabled only while this is true.
  const [sending, setSending] = useState(false);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const inFlight = useRef(false);
  const blocked = useRef(false); // set on conflict
  const failed = useRef(false); // last save errored; wait for the next edit or retry
  const removed = useRef<string[]>([]);

  const flushRef = useRef<() => Promise<boolean>>(async () => true);
  const current = useRef<Promise<boolean> | null>(null); // the save on its way, if any
  const following = useRef(false); // a link click we let through ourselves
  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), AUTOSAVE_MS);
  }, []);

  const send = useCallback(async (): Promise<boolean> => {
    const snapshot = qc.getQueryData<Project>(key);
    if (!snapshot) return false;
    const sentRemoved = [...removed.current];
    dirty.current = false;
    inFlight.current = true;
    setSending(true);
    failed.current = false;
    setStatus("saving");
    setError(null);
    const stop = new AbortController();
    let limit: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      limit = setTimeout(() => {
        stop.abort();
        reject(new ApiError(TIMEOUT_MESSAGE, { code: "timeout" }));
      }, SAVE_TIMEOUT_MS);
    });
    try {
      const saved = await Promise.race([projectsService.update(snapshot, { removedPhotos: sentRemoved, signal: stop.signal }), late]);
      removed.current = removed.current.filter((f) => !sentRemoved.includes(f));
      // Edits made while saving stay: adopt only the new updatedAt, send them next.
      qc.setQueryData<Project>(key, (cur) => (dirty.current && cur ? { ...cur, updatedAt: saved.updatedAt } : saved));
      setStatus(dirty.current ? "saving" : "saved");
      return true;
    } catch (e) {
      const err = stop.signal.aborted ? new ApiError(TIMEOUT_MESSAGE, { code: "timeout" }) : normalizeApiError(e);
      dirty.current = true; // keep the edits so a retry sends them
      if (err instanceof ApiError && err.isConflict) {
        blocked.current = true;
        setStatus("conflict");
        try {
          setServerProject(await projectsService.get(id));
        } catch { /* the banner still shows; Reload refetches */ }
      } else {
        failed.current = true;
        setStatus("error");
        setError(err.message);
      }
      return false;
    } finally {
      clearTimeout(limit);
      inFlight.current = false;
      setSending(false);
      if (dirty.current && !blocked.current && !failed.current) schedule();
    }
  }, [id, key, qc, schedule]);

  // Send what is waiting now. True once nothing is left unsaved; false on a conflict or error.
  // A save already on its way is awaited first, then anything edited meanwhile is sent too.
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (current.current) {
      if (!(await current.current)) return false;
      return flushRef.current();
    }
    if (blocked.current) return false;
    if (!dirty.current) return true;
    const sending = send();
    current.current = sending;
    let ok = false;
    try {
      ok = await sending;
    } finally {
      // cleared here, not in send(): send() can return before this promise is stored
      if (current.current === sending) current.current = null;
    }
    // an edit made while this save was on its way is not saved yet
    return ok && dirty.current ? flushRef.current() : ok;
  }, [send]);
  useEffect(() => { flushRef.current = flush; }, [flush]);

  const save = useCallback(
    (patch: Partial<Project> | ((p: Project) => Partial<Project>)) => {
      const cur = qc.getQueryData<Project>(key);
      if (!cur || blocked.current) return;
      const next = typeof patch === "function" ? patch(cur) : patch;
      qc.setQueryData<Project>(key, { ...cur, ...next });
      dirty.current = true;
      failed.current = false;
      // an edit waiting for the autosave is not "Saved" yet
      setStatus("saving");
      schedule();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, qc, schedule],
  );

  // Drop a photo from the project and remember to tell the server on the next save.
  const removePhoto = useCallback(
    (file: string) => {
      if (!removed.current.includes(file)) removed.current.push(file);
      save((p) => {
        const photoMeta = { ...(p.photoMeta ?? {}) };
        delete photoMeta[file];
        return { photos: (p.photos ?? []).filter((f: string) => f !== file), photoMeta };
      });
    },
    [save],
  );

  // Adopt the server's copy after a conflict (drops local unsaved edits).
  const reload = useCallback(async () => {
    const latest = serverProject ?? (await projectsService.get(id));
    qc.setQueryData(key, latest);
    removed.current = [];
    dirty.current = false;
    blocked.current = false;
    failed.current = false;
    setServerProject(null);
    setStatus("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, qc, serverProject]);

  const retry = useCallback(() => {
    if (failed.current) void flush();
  }, [flush]);

  // Opening the couple again shows the cached copy at once; fetch the server's copy too, since
  // it may have changed meanwhile (another tab, archive or restore), and adopt it only if no
  // edit has started. Without this the next edit could meet a needless conflict.
  useEffect(() => {
    if (!qc.getQueryData<Project>(key)) return; // first visit: useProject loads it
    let live = true;
    Promise.resolve().then(() => projectsService.get(id)).then(
      (fresh) => {
        if (live && fresh && !dirty.current && !inFlight.current && !blocked.current && !current.current) qc.setQueryData(key, fresh);
      },
      () => { /* keep the cached copy; a save still checks updatedAt */ },
    );
    return () => { live = false; };
  }, [id, key, qc]);

  // Leaving the page sends what is still waiting.
  useEffect(() => () => { void flushRef.current(); }, []);

  // Closing or reloading the tab would drop an edit still waiting, a save on its way, or edits
  // whose save failed (for example the studio window was closed), so the browser asks first.
  const unsaved = status === "saving" || status === "error" || status === "conflict" || sending;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!dirty.current && !inFlight.current) return;
      e.preventDefault();
      e.returnValue = ""; // older browsers need this to show the prompt
    };
    window.addEventListener("beforeunload", warn);
    // A link to another page of the studio would unmount this couple, and with it the "Not
    // saved" notice and the tab-close question. Stop the click, save, then follow the link; if
    // the save fails, ask first. Links within this page (the tabs) and new-tab clicks pass.
    const leave = (e: MouseEvent) => {
      if (following.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const to = new URL(link.href, window.location.href);
      if (to.origin !== window.location.origin || to.pathname === window.location.pathname) return;
      if (!dirty.current && !inFlight.current) return;
      e.preventDefault();
      e.stopPropagation();
      void flushRef.current().then((ok) => {
        if (!ok && !window.confirm(LEAVE_QUESTION)) return;
        following.current = true;
        try { link.click(); } finally { following.current = false; }
      });
    };
    window.addEventListener("click", leave, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("click", leave, true);
    };
  }, [unsaved]);

  return { status, sending, error, save, flush, removePhoto, reload, retry, serverProject, pendingRemovedPhotos: removed };
}
