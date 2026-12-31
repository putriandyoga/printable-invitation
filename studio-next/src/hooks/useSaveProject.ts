"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { projectsService } from "@/services/api/projects";
import { ApiError, normalizeApiError } from "@/services/api/apiError";
import type { Project } from "@/services/types/project";
import { queryKeys } from "./queryKeys";

export type SaveStatus = "idle" | "saving" | "saved" | "conflict" | "error";
/** keepalive: the request may outlive the page (sent as it is hidden or closed). */
type SendOptions = { keepalive?: boolean };
export const AUTOSAVE_MS = 800;
/** A save that has not answered after this long is stopped and shown as "Not saved". */
export const SAVE_TIMEOUT_MS = 20_000;
const TIMEOUT_MESSAGE = "The studio did not answer in time.";
const LEAVE_QUESTION = "Your latest edits are not saved. Leave this couple anyway? They may be lost.";

// Couples whose cached copy holds edits the server has not confirmed (waiting, failed or in
// conflict), with the photos removed since. Kept outside the hook so that leaving the couple
// page (for example with the browser's Back button) and coming back still knows the cache is
// not the server's copy: it is then saved, or shown as a conflict, but never replaced.
const unsavedCopies = new WeakMap<QueryClient, Map<string, string[]>>();
const unsavedOf = (qc: QueryClient) => {
  let map = unsavedCopies.get(qc);
  if (!map) unsavedCopies.set(qc, (map = new Map()));
  return map;
};

// The last unsaved edits of each couple, kept in this browser (localStorage) from the edit until
// a save lands: closing the tab can beat the keepalive save, or the studio may be down. Opening
// the couple again in a new tab offers them back ("Restore unsaved edits?").
export const draftKey = (id: string) => `studio:draft:${id}`;
type Draft = { project: Project; removed: string[]; at: number };
/** A draft left by an earlier tab: when it was made, and whether the saved copy changed since. */
export type DraftOffer = { at: number; moved: boolean };
const writeDraft = (id: string, project: Project | undefined, removed: string[]) => {
  if (!project) return;
  try {
    localStorage.setItem(draftKey(id), JSON.stringify({ project, removed, at: Date.now() } satisfies Draft));
  } catch { /* storage full or off: the tab-close question still covers it */ }
};
const readDraft = (id: string): Draft | null => {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(id)) ?? "null") as Draft | null;
    return d && typeof d === "object" && d.project && typeof d.project === "object" ? { ...d, removed: Array.isArray(d.removed) ? d.removed : [] } : null;
  } catch {
    return null;
  }
};
const clearDraft = (id: string) => {
  try { localStorage.removeItem(draftKey(id)); } catch { /* nothing to clear */ }
};
// the same content whatever the key order, leaving out updatedAt
const sameContent = (a: Project, b: Project) => {
  const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon)
    : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => k !== "updatedAt").map((k) => [k, canon((v as Record<string, unknown>)[k])]))
    : v;
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b));
};

// Debounced autosave. `save(patch)` merges the patch into the cached project at once (the UI
// stays live) and sends the whole project, with the updatedAt it last loaded, after 800 ms of
// quiet. Deleted photos wait in a pending list that rides on the next save and is cleared once
// that save succeeds. A 409 stops saving, fetches the server's copy into `serverProject` and
// sets status "conflict" until `reload()` adopts it. Status "saving" means an edit is waiting or
// being sent; `sending` is true only while the request is in flight. `flush()` resolves true when
// nothing is left unsaved (nothing waited, or the save landed) and false on a conflict or error,
// so a caller that needs the saved copy (the export) can stop. A save with no answer after
// SAVE_TIMEOUT_MS is stopped and ends as an error. While an edit waits, a save is on its way or
// the last save failed, closing or reloading the tab asks first (a waiting edit is also sent at
// once, with keepalive, when the page is hidden), and a link to another page of
// the studio saves first and asks only if that save fails. Opening the couple again refreshes
// a cached copy from the server if it holds nothing unsaved and has not changed meanwhile; a
// cached copy with unsaved edits is saved again instead, or shown as a conflict if the server's
// copy moved on. Each edit is also kept in localStorage until it is saved (see draftKey);
// `draft` offers one left by a closed tab, `restoreDraft()` puts it back (and saves it), and
// `discardDraft()` drops it.
export function useSaveProject(id: string) {
  const qc = useQueryClient();
  const key = useMemo(() => queryKeys.project(id), [id]);
  // edits left unsaved by an earlier visit are about to be saved again (see the effect below)
  const [status, setStatus] = useState<SaveStatus>(() => (unsavedOf(qc).has(id) && qc.getQueryData(queryKeys.project(id)) ? "saving" : "idle"));
  const [error, setError] = useState<string | null>(null);
  const [serverProject, setServerProject] = useState<Project | null>(null);
  // A request is on its way. Status "saving" also covers an edit still waiting for the autosave;
  // "Save now" stays usable then and is disabled only while this is true.
  const [sending, setSending] = useState(false);
  const [offer, setOffer] = useState<Draft | null>(null);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const inFlight = useRef(false);
  const blocked = useRef(false); // set on conflict
  const failed = useRef(false); // last save errored; wait for the next edit or retry
  const removed = useRef<string[]>([]);

  const flushRef = useRef<(opts?: SendOptions) => Promise<boolean>>(async () => true);
  const current = useRef<Promise<boolean> | null>(null); // the save on its way, if any
  const following = useRef(false); // a link click we let through ourselves
  const leaving = useRef(false); // a link click is waiting for its save
  const hiddenWhileSaving = useRef(false); // the next save goes as keepalive (the page was hidden)
  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), AUTOSAVE_MS);
  }, []);

  const send = useCallback(async (opts: SendOptions = {}): Promise<boolean> => {
    const snapshot = qc.getQueryData<Project>(key);
    if (!snapshot) return false;
    const keepalive = !!opts.keepalive || hiddenWhileSaving.current;
    hiddenWhileSaving.current = false;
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
      const saved = await Promise.race([projectsService.update(snapshot, { removedPhotos: sentRemoved, signal: stop.signal, ...(keepalive ? { keepalive } : {}) }), late]);
      removed.current = removed.current.filter((f) => !sentRemoved.includes(f));
      // Edits made while saving stay: adopt only the new updatedAt, send them next.
      qc.setQueryData<Project>(key, (cur) => (dirty.current && cur ? { ...cur, updatedAt: saved.updatedAt } : saved));
      if (!dirty.current && !removed.current.length) {
        unsavedOf(qc).delete(id);
        clearDraft(id);
      } else {
        writeDraft(id, qc.getQueryData<Project>(key), removed.current);
      }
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
  const flush = useCallback(async (opts: SendOptions = {}): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (current.current) {
      if (!(await current.current)) return false;
      return flushRef.current(opts);
    }
    if (blocked.current) return false;
    if (!dirty.current) return true;
    const sending = send(opts);
    current.current = sending;
    let ok = false;
    try {
      ok = await sending;
    } finally {
      // cleared here, not in send(): send() can return before this promise is stored
      if (current.current === sending) current.current = null;
    }
    // an edit made while this save was on its way is not saved yet
    return ok && dirty.current ? flushRef.current(opts) : ok;
  }, [send]);
  useEffect(() => { flushRef.current = flush; }, [flush]);

  const save = useCallback(
    (patch: Partial<Project> | ((p: Project) => Partial<Project>)) => {
      const cur = qc.getQueryData<Project>(key);
      if (!cur || blocked.current) return;
      const next = typeof patch === "function" ? patch(cur) : patch;
      qc.setQueryData<Project>(key, { ...cur, ...next });
      unsavedOf(qc).set(id, removed.current);
      writeDraft(id, qc.getQueryData<Project>(key), removed.current);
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
    unsavedOf(qc).delete(id);
    clearDraft(id);
    removed.current = [];
    dirty.current = false;
    blocked.current = false;
    failed.current = false;
    setServerProject(null);
    setStatus("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, qc, serverProject]);

  // A draft left by a tab closed before its save landed. Checked once, when the couple is loaded;
  // not when this tab's cache still holds the edits (they are being saved again, see below), and
  // dropped quietly if the saved copy already has them (the keepalive save landed after all).
  const checked = useRef(false);
  useEffect(() => {
    const check = () => {
      if (checked.current) return;
      const loaded = qc.getQueryData<Project>(key);
      if (!loaded) return;
      checked.current = true;
      if (unsavedOf(qc).has(id)) return;
      const d = readDraft(id);
      if (!d) return;
      if (!d.removed.length && sameContent(d.project, loaded)) clearDraft(id);
      else setOffer(d);
    };
    check();
    return qc.getQueryCache().subscribe((e) => {
      if (e.query.queryHash === JSON.stringify(key)) check();
    });
  }, [id, key, qc]);

  // Put the draft's edits back over the loaded copy and save them. Photos uploaded since stay
  // (after the draft's own, in its order); a photo the draft removed is removed with the save.
  const restoreDraft = useCallback(() => {
    const d = offer;
    setOffer(null);
    if (!d) return;
    for (const f of d.removed) if (!removed.current.includes(f)) removed.current.push(f);
    save((cur) => {
      const have: string[] = cur.photos ?? [];
      const mine: string[] = d.project.photos ?? [];
      const photos = [...mine.filter((f) => have.includes(f)), ...have.filter((f) => !mine.includes(f) && !d.removed.includes(f))];
      const meta = { ...(cur.photoMeta ?? {}), ...(d.project.photoMeta ?? {}) };
      const photoMeta = Object.fromEntries(Object.entries(meta).filter(([f]) => photos.includes(f)));
      return { ...d.project, id: cur.id, updatedAt: cur.updatedAt, photos, photoMeta };
    });
  }, [offer, save]);

  const discardDraft = useCallback(() => {
    setOffer(null);
    clearDraft(id);
  }, [id]);

  const retry = useCallback(() => {
    if (failed.current) void flush();
  }, [flush]);

  // Opening the couple again shows the cached copy at once, and the server's copy is fetched
  // too, since it may have changed meanwhile (another tab, archive or restore).
  // - The cache holds unsaved edits (a save failed before you left): keep them. If the server's
  //   copy has not moved on, save them now; if it has, show the conflict. Never replace them.
  // - Otherwise adopt the server's copy, but only if the cache is still the very object it was
  //   when the request went out, so an edit or a save landing meanwhile is not overwritten.
  // Without this the next edit could meet a needless conflict.
  useEffect(() => {
    const before = qc.getQueryData<Project>(key);
    const pending = unsavedOf(qc).get(id);
    if (!before) {
      unsavedOf(qc).delete(id); // nothing cached any more, so nothing to keep
      return; // first visit: useProject loads it
    }
    if (pending) {
      removed.current = [...pending];
      dirty.current = true;
    }
    let live = true;
    Promise.resolve().then(() => projectsService.get(id)).then(
      (fresh) => {
        if (!live || !fresh) return;
        const cached = qc.getQueryData<Project>(key);
        if (pending) {
          if (inFlight.current || current.current || blocked.current) return;
          if (cached && fresh.updatedAt !== cached.updatedAt) {
            blocked.current = true;
            setServerProject(fresh);
            setStatus("conflict");
          } else {
            void flushRef.current();
          }
          return;
        }
        if (cached === before && !dirty.current && !inFlight.current && !blocked.current && !current.current) qc.setQueryData(key, fresh);
      },
      (e) => {
        // keep the cached copy; a save still checks updatedAt
        if (!live || !pending || inFlight.current || current.current) return;
        failed.current = true;
        setStatus("error");
        setError(normalizeApiError(e).message);
      },
    );
    return () => { live = false; };
  }, [id, key, qc]);

  // Remember the photos removed but not yet saved, for when the couple is opened again.
  useEffect(() => () => {
    const map = unsavedOf(qc);
    if (map.has(id)) map.set(id, removed.current);
  }, [id, qc]);

  // Leaving the page sends what is still waiting.
  useEffect(() => () => { void flushRef.current(); }, []);

  // Hiding the page (switching away, closing the tab or the window) sends a waiting edit at once,
  // as a keepalive request that can finish after the page is gone. With a save already on its way,
  // the edit follows (with keepalive) as soon as that one lands; the browser's leave question
  // covers a tab closed before then.
  useEffect(() => {
    const hidden = (e: Event) => {
      if (e.type === "visibilitychange" && document.visibilityState !== "hidden") return;
      if (!dirty.current || blocked.current) return;
      if (inFlight.current) hiddenWhileSaving.current = true;
      void flushRef.current({ keepalive: true });
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", hidden);
    };
  }, []);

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
      if (!dirty.current && !inFlight.current && !leaving.current) return;
      e.preventDefault();
      e.stopPropagation();
      if (leaving.current) return; // already saving for an earlier click
      leaving.current = true;
      void flushRef.current().then((ok) => {
        leaving.current = false;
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

  const draft = useMemo<DraftOffer | null>(() => {
    if (!offer) return null;
    const loaded = qc.getQueryData<Project>(key);
    return { at: offer.at, moved: !!loaded && loaded.updatedAt !== offer.project.updatedAt };
  }, [offer, qc, key]);

  return { status, sending, error, save, flush, removePhoto, reload, retry, serverProject, pendingRemovedPhotos: removed, draft, restoreDraft, discardDraft };
}
