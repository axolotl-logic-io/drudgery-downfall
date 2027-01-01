import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { readGoalStanding } from "@/server/features/goals/goal-review-reads.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { NewGoal } from "@/web/features/goals/new-goal.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("newGoal.title"));
}

export default async function NewGoalPage(): Promise<JSX.Element> {
  const user = await requireReviewedUser();
  const { active } = await readGoalStanding(user.id);
  return (
    <PageWorkspace inset="padded">
      <NewGoal active={active} />
    </PageWorkspace>
  );
}
