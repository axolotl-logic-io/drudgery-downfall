import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readBadlands } from "@/server/features/fights/badlands-reads.ts";
import { Badlands } from "@/web/features/fights/badlands.tsx";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("fights.badlands") }) };
}
export default async function BadlandsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return <Badlands view={await readBadlands(user.id)} />;
}
