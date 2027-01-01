import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { Store } from "@/web/features/potions/store.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("store.heading"));
}
export default async function StorePage(): Promise<JSX.Element> {
  const user = await requireReviewedUser();
  const { gold, health, potions, skirmish } = await readActivityNow(user.id);
  return (
    <Store
      gold={gold}
      health={health}
      potions={potions}
      skirmishCode={skirmish?.isFighting === true ? skirmish.code : undefined}
    />
  );
}
