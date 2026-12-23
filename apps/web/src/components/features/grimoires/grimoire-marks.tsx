import type { JSX } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { FinderTag } from "@/components/features/grimoires/finder-results.tsx";
import { GRIMOIRE_SHARING_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/copy/features/grimoires/grimoire-status.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";

// A grimoire's marks beside its name: who it's shared with, whether it
// rests, and whether it was deleted.
function GrimoireMarks({
  quest,
  resting,
}: {
  readonly quest: Pick<Grimoire, "sharing" | "status">;
  readonly resting: boolean;
}): JSX.Element {
  const sharing = GRIMOIRE_SHARING_COPY.mark(quest.sharing);
  return (
    <>
      {sharing !== undefined && (
        <FinderTag>
          <Icon className="size-3" line="glyph" name="people" />
          {sharing}
        </FinderTag>
      )}
      {resting === true && <FinderTag>{GRIMOIRES_PAGE_COPY.resting}</FinderTag>}
      {quest.status === "deleted" && (
        <FinderTag>{GRIMOIRE_STATUS_COPY.labels.deleted}</FinderTag>
      )}
    </>
  );
}

export { GrimoireMarks };
