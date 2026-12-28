import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import { Icon } from "@/web/base/icon.tsx";
import { FinderTag } from "@/web/features/grimoires/finder-results.tsx";

function GrimoireSharingMark({
  sharing,
}: {
  readonly sharing: GrimoireSharing;
}): JSX.Element | null {
  const t = useTranslations();
  if (sharing.kind === "private") {
    return null;
  }
  return (
    <FinderTag>
      <Icon className="size-3" line="glyph" name="people" />
      {sharing.kind === "joined"
        ? t("grimoireSharing.marks.joined", { owner: sharing.owner })
        : t("grimoireSharing.marks.shared")}
    </FinderTag>
  );
}

export { GrimoireSharingMark };
