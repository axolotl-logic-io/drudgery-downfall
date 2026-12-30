import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readBadlands } from "@/server/features/fights/badlands-reads.ts";
import { Badlands } from "@/web/features/fights/badlands.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("fights.badlands"));
}
export default async function BadlandsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return <Badlands view={await readBadlands(user.id)} />;
}
