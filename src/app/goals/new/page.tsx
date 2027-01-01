import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActiveGoalCount } from "@/server/features/goals/active-goal-reads.ts";
import { NewGoalPage } from "@/web/features/goals/new-goal-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("newGoal.title"));
}

export default async function Page(): Promise<JSX.Element> {
  const user = await requireUser();
  return <NewGoalPage active={await readActiveGoalCount(user.id)} />;
}
