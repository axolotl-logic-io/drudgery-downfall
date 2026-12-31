import type { Metadata } from "next";
import { connection } from "next/server";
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
  // Everyone in a skirmish changes it, so its reads aren't kept between requests.
  await connection();
  return <Badlands view={await readBadlands(user.id)} />;
}
