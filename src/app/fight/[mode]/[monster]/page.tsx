import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { JSX } from "react";
import { FIGHT_MODE } from "@/domain/features/fights/fight-mode.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { readFightChoices } from "@/server/features/fights/fight-choices-reads.ts";
import { InlineMonsterArt } from "@/web/features/fights/inline-monster-art.tsx";
import { StartSkirmish } from "@/web/features/skirmishes/start-skirmish.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("skirmish.startHeading"));
}

export default async function StartFightPage({
  params,
}: PageProps<"/fight/[mode]/[monster]">): Promise<JSX.Element> {
  const [{ mode: written, monster: id }, view] = await Promise.all([params, readFightChoices()]);
  const mode = FIGHT_MODE.safeParse(written).data;
  const row = view.monsters.find(({ monster }) => monster.id === id);
  if (mode === undefined || row === undefined) {
    notFound();
  }
  return (
    <>
      <InlineMonsterArt monster={row.monster.id} />
      <StartSkirmish mode={mode} monster={row.monster} view={view} />
    </>
  );
}
