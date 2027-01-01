import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { enterBadlands } from "@/server/features/fights/badlands-reads.ts";
import { Badlands } from "@/web/features/fights/badlands.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("fights.badlands"));
}

export default async function BadlandsPage(): Promise<JSX.Element> {
  const { needsHealing } = await enterBadlands();
  return <Badlands needsHealing={needsHealing} />;
}
