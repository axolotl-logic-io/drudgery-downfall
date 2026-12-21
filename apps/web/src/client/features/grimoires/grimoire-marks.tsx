import type { JSX } from "react";
import type { GrimoireListEntry } from "@/shared/domain/grimoires/grimoire-list.ts";
import { GRIMOIRE_SHARING_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/shared/presentation/copy/grimoire-status.ts";
import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
import { FinderTag } from "@/shared/presentation/ui/finder-results.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

// A grimoire's marks beside its name: who it's shared with, whether it
// rests, and whether it was deleted.
function GrimoireMarks({
  entry,
}: {
  readonly entry: GrimoireListEntry;
}): JSX.Element {
  const { quest, resting } = entry;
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
