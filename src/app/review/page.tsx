import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readGoalStanding, readGoalsToReview } from "@/server/features/goals/goal-review-reads.ts";
import { HOME_PATH } from "@/shared/constants/routes.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { GoalReview } from "@/web/features/goals/goal-review.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("review.title"));
}

export default async function ReviewPage(): Promise<JSX.Element> {
  const { id: user } = await requireUser();
  if (!(await readGoalStanding(user)).needsReview) {
    redirect(HOME_PATH);
  }
  return (
    <PageWorkspace inset="padded">
      <GoalReview goals={await readGoalsToReview(user)} />
    </PageWorkspace>
  );
}
