import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { readGoalStanding } from "@/server/features/goals/goal-review-reads.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { NewGoalPage } from "@/web/features/goals/new-goal-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("newGoal.title"));
}

export default async function Page(): Promise<JSX.Element> {
  const user = await requireReviewedUser();
  const { active } = await readGoalStanding(user.id);
  return <NewGoalPage active={active} />;
}
