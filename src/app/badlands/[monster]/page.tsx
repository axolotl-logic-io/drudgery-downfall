import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { skirmishMonsterById } from "@/rules/features/fights/monsters.ts";
import { readBadlands } from "@/server/features/fights/badlands-reads.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { StartSkirmish } from "@/web/features/skirmishes/start-skirmish.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("skirmish.startHeading"));
}

export default async function StartSkirmishPage({
  params,
}: PageProps<"/badlands/[monster]">): Promise<JSX.Element> {
  const [{ monster: id }, user] = await Promise.all([params, requireReviewedUser()]);
  // Everyone in a skirmish changes it, so its reads aren't kept between requests.
  await connection();
  const monster = skirmishMonsterById(id);
  const view = await readBadlands(user.id);
  const isWithinReach = view.skirmishMonsters.withinReach.some((row) => row.monster.id === id);
  if (monster === undefined || !isWithinReach) {
    notFound();
  }
  return <StartSkirmish monster={monster} view={view} />;
}
