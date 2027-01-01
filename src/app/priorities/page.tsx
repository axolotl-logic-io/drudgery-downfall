import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { readPriorities } from "@/server/features/priorities/priority-reads.ts";
import { Priorities } from "@/web/features/priorities/priorities.tsx";
import { PageNotFound } from "@/web/features/site/page-not-found.tsx";

export async function generateMetadata(): Promise<Metadata> {
  const { isPrioritizeOn } = await requireUser();
  return pageMetadata((t) =>
    isPrioritizeOn ? t("priorities.heading") : t("problems.notFoundHeading"),
  );
}

export default async function PrioritiesPage(): Promise<JSX.Element> {
  const user = await requireReviewedUser();
  if (!user.isPrioritizeOn) {
    const t = await getTranslations();
    return <PageNotFound message={t("problems.pageNotFound")} />;
  }
  return <Priorities {...(await readPriorities(user.id))} />;
}
