import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readGoalsPage } from "@/server/features/goals/goals-page-reads.ts";
import { GoalsPage } from "@/web/features/goals/goals-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("goalsPage.name"));
}

export default async function Page(): Promise<JSX.Element> {
  const { id } = await requireUser();
  return <GoalsPage {...(await readGoalsPage(id))} />;
}
