import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { readSkirmishInProgress } from "@/server/features/skirmishes/skirmish-reads.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("home.heading"));
}

export default async function Page(): Promise<JSX.Element> {
  const user = await requireReviewedUser();
  const [activity, home] = await Promise.all([readActivityNow(user.id), readHome(user.id)]);
  const { skirmish } = activity;
  const fight =
    skirmish?.isFighting === true ? await readSkirmishInProgress(user.id, skirmish.id) : undefined;
  return <HomePage activity={activity} fight={fight} home={home} />;
}
