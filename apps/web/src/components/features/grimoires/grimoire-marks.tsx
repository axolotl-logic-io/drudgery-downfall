import type { JSX } from "react";
import { FinderTag } from "@/components/features/grimoires/finder-results.tsx";
import { GrimoireSharingMark } from "@/components/features/grimoires/grimoire-sharing-mark.tsx";
import { GRIMOIRE_STATUS_COPY } from "@/copy/features/grimoires/grimoire-status.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";

// A grimoire's marks beside its name: who it's shared with, whether it
// rests, and whether it was deleted.
function GrimoireMarks({
  grimoire,
  resting = false,
}: {
  readonly grimoire: Pick<Grimoire, "sharing" | "status">;
  readonly resting?: boolean;
}): JSX.Element {
  return (
    <>
      <GrimoireSharingMark sharing={grimoire.sharing} />
      {resting === true && <FinderTag>{GRIMOIRES_PAGE_COPY.resting}</FinderTag>}
      {grimoire.status === "deleted" && (
        <FinderTag>{GRIMOIRE_STATUS_COPY.deletedTag}</FinderTag>
      )}
    </>
  );
}

export { GrimoireMarks };
