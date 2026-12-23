import type { JSX } from "react";
import { GRIMOIRE_SHARING_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";

// The short marker a multi-user quest carries where quests are listed:
// "Shared" on the user's own, and the owner's name on someone else's. A
// private quest shows none.
function GrimoireSharingMark({
  sharing,
}: {
  readonly sharing: GrimoireSharing;
}): JSX.Element | null {
  const mark = GRIMOIRE_SHARING_COPY.mark(sharing);
  if (mark === undefined) {
    return null;
  }
  return (
    <span className="inline-flex max-w-full items-center rounded-control border border-line px-1.5 text-xs wrap-anywhere text-muted">
      {mark}
    </span>
  );
}

export { GrimoireSharingMark };
