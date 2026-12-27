import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { Priorities } from "@/client/features/priorities/priorities.tsx";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readPriorityPairs } from "@/server/features/priorities/priority-reads.ts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("priorities.heading") }) };
}

export default async function PrioritiesPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return <Priorities pairs={await readPriorityPairs(user.id)} />;
}
