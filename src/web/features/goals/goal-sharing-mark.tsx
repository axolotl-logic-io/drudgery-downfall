import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { GoalSharing } from "@/domain/features/goals/membership.ts";
import { Icon } from "@/web/base/icon.tsx";
import { FinderTag } from "@/web/features/goals/finder-results.tsx";

function GoalSharingMark({ sharing }: { readonly sharing: GoalSharing }): JSX.Element | null {
  const t = useTranslations();
  if (sharing.kind === "private") {
    return null;
  }
  return (
    <FinderTag>
      <Icon className="size-3" line="glyph" name="people" />
      {sharing.kind === "joined"
        ? t("goalSharing.marks.joined", { owner: sharing.owner })
        : t("goalSharing.marks.shared")}
    </FinderTag>
  );
}

export { GoalSharingMark };
