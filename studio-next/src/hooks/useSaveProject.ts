"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { projectsService } from "@/services/api/projects";
import { ApiError, normalizeApiError } from "@/services/api/apiError";
import type { Project } from "@/services/types/project";
import { queryKeys } from "./queryKeys";

export type SaveStatus = "idle" | "saving" | "saved" | "conflict" | "error";
export const AUTOSAVE_MS = 800;

// Debounced autosave. `save(patch)` merges the patch into the cached project at once (the UI
// stays live) and sends the whole project, with the updatedAt it last loaded, after 800 ms of
// quiet. Deleted photos wait in a pending list that rides on the next save and is cleared once
// that save succeeds. A 409 stops saving, fetches the server's copy into `serverProject` and
// sets status "conflict" until `reload()` adopts it. Status "saving" means an edit is waiting or
// being sent; `sending` is true only while the request is in flight. `flush()` resolves true when
// nothing is left unsaved (nothing waited, or the save landed) and false on a conflict or error,
// so a caller that needs the saved copy (the export) can stop. While an edit waits, a save is on
// its way or the last save failed, closing or reloading the tab asks first.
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
    try {
      const saved = await projectsService.update(snapshot, { removedPhotos: sentRemoved });
      removed.current = removed.current.filter((f) => !sentRemoved.includes(f));
      // Edits made while saving stay: adopt only the new updatedAt, send them next.
      qc.setQueryData<Project>(key, (cur) => (dirty.current && cur ? { ...cur, updatedAt: saved.updatedAt } : saved));
      setStatus(dirty.current ? "saving" : "saved");
      return true;
    } catch (e) {
      const err = normalizeApiError(e);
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
      inFlight.current = false;
      setSending(false);
      current.current = null;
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
    current.current = send();
    return current.current;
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
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  return { status, sending, error, save, flush, removePhoto, reload, retry, serverProject, pendingRemovedPhotos: removed };
}
