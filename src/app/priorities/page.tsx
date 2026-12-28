import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readPriorityPairs } from "@/server/features/priorities/priority-reads.ts";
import { Priorities } from "@/web/features/priorities/priorities.tsx";
import { PageNotFound } from "@/web/features/site/page-not-found.tsx";

export async function generateMetadata(): Promise<Metadata> {
  const [t, user] = await Promise.all([getTranslations(), requireUser()]);
  const page = user.isPrioritizeOn
    ? t("priorities.heading")
    : t("problems.notFoundHeading");
  return { title: t("site.pageTitle", { page }) };
}

export default async function PrioritiesPage(): Promise<JSX.Element> {
  const user = await requireUser();
  if (!user.isPrioritizeOn) {
    const t = await getTranslations();
    return <PageNotFound message={t("problems.pageNotFound")} />;
  }
  return <Priorities pairs={await readPriorityPairs(user.id)} />;
}
