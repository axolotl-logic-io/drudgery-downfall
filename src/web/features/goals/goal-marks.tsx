import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { FinderTag } from "@/web/features/goals/finder-results.tsx";
import { GoalSharingMark } from "@/web/features/goals/goal-sharing-mark.tsx";

function GoalMarks({ goal }: { readonly goal: Pick<Goal, "sharing" | "status"> }): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <GoalSharingMark sharing={goal.sharing} />
      {goal.status !== "active" && <FinderTag>{t(`goalStatus.tags.${goal.status}`)}</FinderTag>}
    </>
  );
}

export { GoalMarks };
