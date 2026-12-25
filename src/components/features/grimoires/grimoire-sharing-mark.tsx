import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { FinderTag } from "@/components/features/grimoires/finder-results.tsx";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";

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
