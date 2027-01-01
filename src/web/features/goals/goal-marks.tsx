import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { GoalSharingMark } from "@/web/features/goals/goal-sharing-mark.tsx";
import { GoalTag } from "@/web/features/goals/goal-tag.tsx";

function GoalMarks({ goal }: { readonly goal: Pick<Goal, "sharing" | "status"> }): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <GoalSharingMark sharing={goal.sharing} />
      {goal.status !== "active" && <GoalTag>{t(`goalStatus.tags.${goal.status}`)}</GoalTag>}
    </>
  );
}

export { GoalMarks };
