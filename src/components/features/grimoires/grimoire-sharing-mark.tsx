import type { JSX } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { FinderTag } from "@/components/features/grimoires/finder-results.tsx";
import { GRIMOIRE_SHARING_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";

// The tag that a grimoire with members carries beside its name, in lists and on
// its own page: "Shared" on the user's own, and the owner's name on someone
// else's. A private grimoire has none.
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
    <FinderTag>
      <Icon className="size-3" line="glyph" name="people" />
      {mark}
    </FinderTag>
  );
}

export { GrimoireSharingMark };
