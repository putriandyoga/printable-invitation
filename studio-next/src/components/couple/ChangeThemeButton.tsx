"use client";

import { useState } from "react";
import { Palette } from "lucide-react";
import { useCouple } from "@/components/couple/CoupleProvider";
import ThemeSwitchDialog from "@/components/couple/ThemeSwitchDialog";
import { useProject } from "@/hooks/useProject";
import { useThemes } from "@/hooks/useThemes";

/** "Change theme" on the couple page: the dialog shows what will change, then saves through the autosave. */
export default function ChangeThemeButton() {
  const { id, status, save, flush } = useCouple();
  const project = useProject(id).data;
  const themes = useThemes().data;
  const [open, setOpen] = useState(false);
  const current = themes?.find((t) => t.id === project?.themeId);
  // during a conflict nothing is saved, so a theme change would be lost
  const conflict = status === "conflict";

  return (
    <>
      <button type="button" className="btn btn-sm btn-ghost gap-2" disabled={!project || !current || !themes || conflict} title={conflict ? "Reload the couple first" : undefined} onClick={() => setOpen(true)}>
        <Palette aria-hidden className="size-4" />
        Change theme
      </button>
      {open && project && current && themes && (
        <ThemeSwitchDialog
          project={project}
          current={current}
          themes={themes}
          onClose={() => setOpen(false)}
          onApply={(next) => {
            save({ themeId: next.themeId, pieces: next.pieces, themeHistory: next.themeHistory });
            void flush();
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
