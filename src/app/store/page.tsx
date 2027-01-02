import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { Store } from "@/web/features/potions/store.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("store.heading"));
}
export default async function StorePage(): Promise<JSX.Element> {
  const user = await requireUser();
  const { bestiary, gold, health, potions } = await readActivityNow(user.id);
  return <Store bestiary={bestiary} gold={gold} health={health} potions={potions} />;
}
