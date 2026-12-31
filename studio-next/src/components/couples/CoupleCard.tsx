"use client";

import { useCallback, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { Copy, Archive, ArchiveRestore, MoreVertical, FolderOpen, CalendarDays } from "lucide-react";
import { useDialog } from "@/hooks/useDialog";
import { useEscape } from "@/hooks/useEscape";
import { fontStack } from "@/hooks/useThemeFonts";
import { projectsService } from "@/services/api/projects";
import type { ProjectSummary } from "@/services/types/project";
import type { PublicTheme } from "@/services/types/theme";
import { formatDate, timeAgo } from "@/utils/date";

type Props = {
  couple: ProjectSummary;
  theme?: PublicTheme;
  onDuplicate: (id: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
  busy?: boolean;
};

export default function CoupleCard({ couple, theme, onDuplicate, onArchive, onRestore, busy }: Props) {
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const actions = useRef<HTMLButtonElement>(null);
  // Escape closes the menu (the archive question closes itself)
  useEscape(useCallback(() => setMenu(false), []), menu);
  const names = `${couple.bride} & ${couple.groom}${couple.copy ? " (copy)" : ""}`;
  const thumb = couple.cover ? projectsService.photoUrl(couple.id, couple.cover, "preview") : theme?.preview;
  const date = formatDate(couple.date);

  return (
    <article className="relative flex flex-col overflow-hidden rounded-xl border border-base-300 bg-base-100 transition-shadow hover:shadow-md">
      <Link href={`/couples/${couple.id}`} aria-label={`Open ${names}`} className="flex flex-col rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
        <div className="aspect-3/2 w-full overflow-hidden bg-base-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {thumb && <img src={thumb} alt="" className="size-full object-cover" loading="lazy" />}
        </div>
        <div className="flex min-w-0 flex-col gap-1 p-4 pr-12">
          <h2
            title={`${couple.bride} & ${couple.groom}`}
            className="truncate text-2xl leading-tight text-base-content"
            style={{ fontFamily: fontStack(theme?.displayFont) }}
          >
            {`${couple.bride} & ${couple.groom}`}
            {couple.copy && <span className="ml-2 align-middle font-sans text-sm text-base-content/70">(copy)</span>}
          </h2>
          <p className="flex items-center gap-1.5 text-sm text-base-content/70">
            <CalendarDays className="size-3.5 shrink-0" />
            <span className="truncate">{date || "No date yet"}</span>
            {couple.archived && <span className="badge badge-sm badge-neutral ml-1 shrink-0">Archived</span>}
          </p>
          <p className="truncate text-xs text-base-content/70">{theme?.name ?? couple.themeId}</p>
          <p className="truncate text-xs text-base-content/70">Updated {timeAgo(couple.updatedAt)}</p>
        </div>
      </Link>

      <div className="absolute bottom-3 right-2">
        <button
          ref={actions}
          type="button"
          aria-label={`Actions for ${names}`} title={`Actions for ${names}`}
          aria-haspopup="menu"
          aria-expanded={menu}
          className="btn btn-ghost btn-sm btn-circle pointer-coarse:size-11"
          onClick={() => setMenu((m) => !m)}
          onBlur={(e) => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) setMenu(false); }}
        >
          <MoreVertical className="size-4" />
        </button>
        {menu && (
          <ul
            role="menu"
            className="absolute bottom-full right-0 z-20 mb-1 w-44 rounded-lg border border-base-300 bg-base-100 p-1 shadow-md"
            onBlur={(e) => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) setMenu(false); }}
          >
            <li role="none">
              <Link role="menuitem" href={`/couples/${couple.id}`} className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-base-200">
                <FolderOpen className="size-4" /> Open
              </Link>
            </li>
            <li role="none">
              <button role="menuitem" type="button" disabled={busy} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-base-200"
                onClick={() => { setMenu(false); onDuplicate(couple.id); }}>
                <Copy className="size-4" /> Duplicate
              </button>
            </li>
            <li role="none">
              {couple.archived ? (
                <button role="menuitem" type="button" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-base-200"
                  onClick={() => { setMenu(false); onRestore(couple.id); }}>
                  <ArchiveRestore className="size-4" /> Restore
                </button>
              ) : (
                <button role="menuitem" type="button" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-error hover:bg-base-200"
                  onClick={() => { setMenu(false); setConfirm(true); }}>
                  <Archive className="size-4" /> Archive
                </button>
              )}
            </li>
          </ul>
        )}
      </div>

      {confirm && (
        <ArchiveQuestion
          names={names}
          returnTo={actions}
          onCancel={() => setConfirm(false)}
          onArchive={() => { setConfirm(false); onArchive(couple.id); }}
        />
      )}
    </article>
  );
}

type QuestionProps = { names: string; returnTo: RefObject<HTMLButtonElement | null>; onCancel: () => void; onArchive: () => void };

/** "Archive …?": Tab stays on its two buttons, Escape (anywhere) is Cancel, and the focus goes back
 *  to the card's Actions button (the menu item that opened it is gone). */
function ArchiveQuestion({ names, returnTo, onCancel, onArchive }: QuestionProps) {
  const box = useDialog(onCancel, returnTo);
  return (
    <div className="modal modal-open" role="dialog" aria-modal="true" aria-label={`Archive ${names}`}>
      <div ref={box} className="modal-box">
        <h3 className="text-lg font-medium">Archive {names}?</h3>
        <p className="py-3 text-body text-base-content/70">
          The couple leaves your list. Nothing is deleted: the files stay in the data folder.
        </p>
        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn btn-error" autoFocus onClick={onArchive}>Archive</button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={onCancel} />
    </div>
  );
}
