"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { projectsService } from "@/services/api/projects";
import { ApiError, normalizeApiError } from "@/services/api/apiError";
import type { Project } from "@/services/types/project";
import { normalizeProject } from "@/engine/project.js";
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
// The last copy the server confirmed for each couple: the base a draft's edits started from.
const baseCopies = new WeakMap<QueryClient, Map<string, Project>>();
const basesOf = (qc: QueryClient) => {
  let map = baseCopies.get(qc);
  if (!map) baseCopies.set(qc, (map = new Map()));
  return map;
};

// The unsaved edits of each couple, kept in this browser (localStorage) from the edit until a
// save lands: closing the tab can beat the keepalive save, or the studio may be down. Each tab
// writes its own draft (draftKey with its TAB id): the edited copy, the saved copy the edits
// started from (base), the copy last sent while its answer is awaited (sent), when, and the
// couple's createdAt. A tab clears only its own draft, or the one it was offered. Opening the
// couple offers the newest draft another tab left ("Restore unsaved edits?"), or this tab's own
// once the cache no longer holds its edits, moved under heldKey so the tab that wrote it can no
// longer change it; the others wait until that one is restored or discarded.
const TAB = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const draftKey = (id: string, tab: string = TAB) => `studio:draft:${id}:${tab}`;
export const heldKey = (id: string, tab: string) => `studio:held:${id}:${tab}`;
export type Draft = { tab: string; at: number; createdAt?: string; base: Project; project: Project; removed: string[]; sent?: Project };
/** The draft offered: when it was made, whether the couple was saved since, and how many of its
 *  changes the newer saved copy changed too (those keep the newer value). */
export type DraftOffer = { at: number; moved: boolean; changes: number; kept: number };
/** What Restore did: the changes put back, and those kept from the newer copy. */
export type RestoreResult = { restored: number; kept: number };

const storage = () => {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
};
const writeDraft = (id: string, d: Omit<Draft, "tab" | "at">) => {
  const ls = storage();
  if (!ls) return;
  try {
    ls.setItem(draftKey(id), JSON.stringify({ ...d, tab: TAB, at: Date.now() } satisfies Draft));
  } catch {
    // storage full: an older draft of this tab must not stand in for these edits
    try { ls.removeItem(draftKey(id)); } catch { /* nothing more to do */ }
  }
};
const removeKey = (k: string) => {
  try { storage()?.removeItem(k); } catch { /* nothing to clear */ }
};
const parseDraft = (id: string, text: string | null): Draft | null => {
  try {
    const d = JSON.parse(text ?? "null") as Draft | null;
    if (!d || typeof d !== "object" || typeof d.at !== "number" || typeof d.tab !== "string") return null;
    if (!d.project || typeof d.project !== "object" || d.project.id !== id) return null;
    if (!d.base || typeof d.base !== "object" || d.base.id !== id) return null;
    const sent = d.sent && typeof d.sent === "object" && d.sent.id === id ? d.sent : undefined;
    return { ...d, sent, removed: Array.isArray(d.removed) ? d.removed.filter((f) => typeof f === "string") : [] };
  } catch {
    return null;
  }
};
// the drafts other tabs left for this couple, and the ones held for an offer (own: this tab's
// too): [storage key, draft]
const otherDrafts = (id: string, own = false): [string, Draft][] => {
  const ls = storage();
  if (!ls) return [];
  const out: [string, Draft][] = [];
  try {
    const all: string[] = [];
    for (let i = 0; i < ls.length; i++) all.push(ls.key(i) ?? "");
    for (const k of all) {
      if (!k || (!own && k === draftKey(id))) continue;
      if (!k.startsWith(`studio:draft:${id}:`) && !k.startsWith(`studio:held:${id}:`)) continue;
      const d = parseDraft(id, ls.getItem(k));
      if (d) out.push([k, d]);
      else removeKey(k);
    }
  } catch { /* storage unavailable */ }
  return out;
};

// The project as the server stores it (its defaults filled in, every photo with a role), so a
// draft compares with a saved copy field by field.
const normal = (p: Project): Project => {
  let n: Project;
  try { n = normalizeProject(p) as Project; } catch { n = { ...p }; }
  const meta = n.photoMeta && typeof n.photoMeta === "object" ? n.photoMeta : {};
  const photos: string[] = Array.isArray(n.photos) ? n.photos : [];
  return { ...n, photoMeta: Object.fromEntries(photos.map((f) => [f, meta[f]?.role === "other" ? { role: "other" } : { role: "prewedding" }])) };
};
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => [k, canon((v as Record<string, unknown>)[k])]))
  : v;
const same = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
// fields the server owns: never taken from a draft
const OWN = new Set(["id", "updatedAt", "createdAt", "schema"]);

// fields that only make sense together: each group merges as one field
const GROUPS = [["photos", "photoMeta"], ["events", "hiddenEvents"]];
const GROUPED = new Set(GROUPS.flat());

/**
 * A three-way merge of a draft into the current copy, field by field: a field the draft changed
 * (against the saved copy it started from) takes the draft's value, unless the current copy
 * changed it too since then, which keeps the current value (kept). A current value equal to what
 * the draft's own tab last sent (sent: a save that landed after the tab closed) counts as
 * unchanged. Objects merge key by key; lists (events, families) are one field each; the photos and
 * their roles, and the events and the hidden events, are one field each.
 */
export function mergeDraft(base: Project, mine: Project, theirs: Project, sent?: Project): { project: Project; restored: number; kept: number; photos: boolean } {
  const b = normal(base), m = normal(mine), t = normal(theirs), sn = sent ? normal(sent) : null;
  let restored = 0, kept = 0;
  const merge = (bv0: unknown, mv: unknown, tv: unknown, sv: unknown): unknown => {
    // the current value is what the draft's tab sent itself: not a change made elsewhere
    const bv = sn && sv !== undefined && same(tv, sv) ? sv : bv0;
    if (same(mv, bv)) return tv;
    if (same(mv, tv)) return tv;
    if (same(tv, bv)) { restored++; return mv; }
    if (isObj(bv) && isObj(mv) && isObj(tv)) {
      const out: Record<string, unknown> = {};
      const so = isObj(sv) ? sv : {};
      for (const k of new Set([...Object.keys(bv), ...Object.keys(mv), ...Object.keys(tv)])) {
        const v = merge(bv[k], mv[k], tv[k], so[k]);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    kept++;
    return tv;
  };
  const out: Record<string, unknown> = { ...theirs };
  for (const k of new Set([...Object.keys(b), ...Object.keys(m)])) {
    if (OWN.has(k) || GROUPED.has(k)) continue;
    const bv = sn && same(t[k], sn[k]) ? sn[k] : b[k];
    // a field the draft did not change, or changed as the current copy has it, stays as it is
    if (same(m[k], bv) || same(m[k], t[k])) continue;
    const v = merge(b[k], m[k], t[k], sn ? sn[k] : undefined);
    if (v === undefined) delete out[k];
    else out[k] = v;
  }
  // each group together: all of the draft's, or all of the current copy's
  let photos = false;
  for (const g of GROUPS) {
    const pick = (p: Project | null) => (p ? Object.fromEntries(g.map((k) => [k, p[k]])) : null);
    const bg = sn && same(pick(t), pick(sn)) ? pick(sn) : pick(b);
    if (same(pick(m), bg) || same(pick(m), pick(t))) continue;
    if (same(pick(t), bg)) {
      for (const k of g) {
        if (m[k] === undefined) delete out[k];
        else out[k] = m[k];
      }
      restored++;
      if (g[0] === "photos") photos = true;
    } else kept++;
  }
  return { project: out as Project, restored, kept, photos };
}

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
// `draft` offers one another tab left, `restoreDraft()` merges it into the current copy (mergeDraft)
// and saves it, `restored` says what that did, and `discardDraft()` drops it.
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
  // the draft offered, under its held key, and what Restore did
  const [offer, setOffer] = useState<{ key: string; d: Draft } | null>(null);
  const [restored, setRestored] = useState<RestoreResult | null>(null);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const inFlight = useRef(false);
  const blocked = useRef(false); // set on conflict
  const failed = useRef(false); // last save errored; wait for the next edit or retry
  const removed = useRef<string[]>([]);
  // the copy last sent whose answer has not come (it may have landed all the same)
  const sentCopy = useRef<Project | null>(null);
  // edits made here (not by Restore), and how many there were when the offer appeared: a save
  // that carries a newer edit ends the offer, the save of a restored draft does not
  const edits = useRef(0);
  const editsAtOffer = useRef(0);
  const restoring = useRef(false);
  // this tab's draft of the edits not yet saved, on the copy they started from (see draftKey)
  const keepDraft = useCallback(() => {
    const project = qc.getQueryData<Project>(key);
    const base = basesOf(qc).get(id);
    if (!project || !base) return;
    writeDraft(id, { createdAt: base.createdAt, base, project, removed: [...removed.current], ...(sentCopy.current ? { sent: sentCopy.current } : {}) });
  }, [id, key, qc]);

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
    const sentEdits = edits.current;
    sentCopy.current = snapshot;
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
      basesOf(qc).set(id, saved);
      sentCopy.current = null;
      // an edit newer than the offer is saved: the offer of the older draft goes (it stays
      // stored, for later)
      if (sentEdits > editsAtOffer.current) setOffer(null);
      if (!dirty.current && !removed.current.length) {
        unsavedOf(qc).delete(id);
        removeKey(draftKey(id));
      } else {
        keepDraft();
      }
      setStatus(dirty.current ? "saving" : "saved");
      return true;
    } catch (e) {
      const err = stop.signal.aborted ? new ApiError(TIMEOUT_MESSAGE, { code: "timeout" }) : normalizeApiError(e);
      dirty.current = true; // keep the edits so a retry sends them
      if (err instanceof ApiError && err.isConflict) {
        blocked.current = true;
        sentCopy.current = null; // the server refused this copy, so it was never saved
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
  }, [id, key, qc, schedule, keepDraft]);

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

  // true when the edit was taken; false when there is no copy yet or a conflict blocks edits
  const save = useCallback(
    (patch: Partial<Project> | ((p: Project) => Partial<Project>)): boolean => {
      const cur = qc.getQueryData<Project>(key);
      if (!cur || blocked.current) return false;
      const next = typeof patch === "function" ? patch(cur) : patch;
      // nothing unsaved yet: the cached copy is the server's, the base these edits start from
      if (!basesOf(qc).has(id) || (!dirty.current && !inFlight.current && !unsavedOf(qc).has(id))) basesOf(qc).set(id, cur);
      qc.setQueryData<Project>(key, { ...cur, ...next });
      unsavedOf(qc).set(id, removed.current);
      if (!restoring.current) edits.current++;
      keepDraft();
      dirty.current = true;
      failed.current = false;
      // an edit waiting for the autosave is not "Saved" yet
      setStatus("saving");
      schedule();
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, qc, schedule, keepDraft],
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
    basesOf(qc).set(id, latest);
    unsavedOf(qc).delete(id);
    removeKey(draftKey(id));
    setOffer(null);
    removed.current = [];
    sentCopy.current = null;
    dirty.current = false;
    blocked.current = false;
    failed.current = false;
    setServerProject(null);
    setStatus("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, qc, serverProject]);

  // A draft another tab left (closed before its save landed, or still open with an edit waiting).
  // Checked once the couple is loaded, and again after an offer is restored or discarded. Drafts of
  // another couple that had this folder (createdAt differs) and drafts with nothing the loaded copy
  // already holds (the keepalive save landed after all) go quietly; the newest of the rest is
  // offered, even when the newer copy changed all it touches (the banner then says so).
  const offerNext = useCallback(() => {
    const loaded = qc.getQueryData<Project>(key);
    if (!loaded) return false;
    if (!basesOf(qc).has(id) && !unsavedOf(qc).has(id)) basesOf(qc).set(id, loaded);
    const fresh: [string, Draft][] = [];
    // this tab's own draft too when nothing here holds its edits any more (the cache was cleared)
    const own = !unsavedOf(qc).has(id) && !dirty.current && !inFlight.current;
    for (const [k, d] of otherDrafts(id, own)) {
      const other = d.createdAt && loaded.createdAt && d.createdAt !== loaded.createdAt;
      const m = other ? null : mergeDraft(d.base, d.project, loaded, d.sent);
      // nothing it would put back and nothing changed since: the saved copy holds it already
      if (!m || (m.restored === 0 && m.kept === 0)) removeKey(k);
      else fresh.push([k, d]);
    }
    if (!fresh.length) {
      setOffer(null);
      return true;
    }
    const [k, d] = fresh.reduce((a, b) => (b[1].at > a[1].at ? b : a));
    // held under its own key: the tab that wrote it (if still open) can't change or clear it now
    let held = k;
    if (k.startsWith("studio:draft:")) {
      held = heldKey(id, d.tab);
      try {
        storage()?.setItem(held, JSON.stringify(d));
        removeKey(k);
      } catch { held = k; }
    }
    editsAtOffer.current = edits.current;
    setOffer({ key: held, d });
    return true;
  }, [id, key, qc]);
  const checked = useRef(false);
  useEffect(() => {
    const check = () => {
      if (!checked.current && offerNext()) checked.current = true;
    };
    check();
    return qc.getQueryCache().subscribe((e) => {
      if (e.query.queryHash === JSON.stringify(key)) check();
    });
  }, [key, qc, offerNext]);

  // Merge the offered draft into the current copy (mergeDraft) and save it: only what the draft
  // changed, and not what the newer copy changed too. A photo the draft removed goes with the save.
  const restoreDraft = useCallback(() => {
    const o = offer;
    const cur = qc.getQueryData<Project>(key);
    if (!o || !cur || blocked.current) return;
    const m = mergeDraft(o.d.base, o.d.project, cur, o.d.sent);
    if (m.photos) for (const f of o.d.removed) if ((cur.photos ?? []).includes(f) && !removed.current.includes(f)) removed.current.push(f);
    restoring.current = true;
    try {
      if (m.restored) save(() => ({ ...m.project, id: cur.id, updatedAt: cur.updatedAt }));
    } finally { restoring.current = false; }
    removeKey(o.key);
    setRestored({ restored: m.restored, kept: m.kept });
    setOffer(null);
    offerNext();
  }, [offer, qc, key, save, offerNext]);

  const discardDraft = useCallback(() => {
    if (offer) removeKey(offer.key);
    setOffer(null);
    offerNext();
  }, [offer, offerNext]);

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
        if (cached === before && !dirty.current && !inFlight.current && !blocked.current && !current.current) {
          qc.setQueryData(key, fresh);
          basesOf(qc).set(id, fresh);
        }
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
      // the draft written again: another tab may have taken it to offer, and dropped it
      if (dirty.current || removed.current.length) keepDraft();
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
  }, [keepDraft]);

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

  // what Restore would do with the copy as it is now
  const loaded = qc.getQueryData<Project>(key);
  const draft = useMemo<DraftOffer | null>(() => {
    if (!offer || !loaded) return null;
    const m = mergeDraft(offer.d.base, offer.d.project, loaded, offer.d.sent);
    return { at: offer.d.at, moved: loaded.updatedAt !== offer.d.base.updatedAt, changes: m.restored, kept: m.kept };
  }, [offer, loaded]);
  const dismissRestored = useCallback(() => setRestored(null), []);

  return { status, sending, error, save, flush, removePhoto, reload, retry, serverProject, pendingRemovedPhotos: removed, draft, restoreDraft, discardDraft, restored, dismissRestored };
}
