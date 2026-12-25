import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { Badlands } from "@/components/features/fights/badlands.tsx";
import { readBadlands } from "@/components/features/fights/badlands-reads.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("fights.badlands") }) };
}
export default async function BadlandsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return <Badlands view={await readBadlands(user.id)} />;
}
