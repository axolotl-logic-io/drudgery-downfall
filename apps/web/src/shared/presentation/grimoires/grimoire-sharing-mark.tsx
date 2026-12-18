import type { JSX } from "react";
import type { GrimoireSharing } from "@/shared/contracts/grimoires/membership.ts";
import { GRIMOIRE_SHARING_COPY } from "@/shared/presentation/copy/grimoire-members.ts";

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
    <span className="wrap-anywhere inline-flex max-w-full items-center rounded-control border border-line px-1.5 text-muted text-xs">
      {mark}
    </span>
  );
}

export { GrimoireSharingMark };
