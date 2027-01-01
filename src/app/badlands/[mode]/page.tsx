import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { JSX } from "react";
import { FIGHT_MODE } from "@/domain/features/fights/fight-mode.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { enterBadlands } from "@/server/features/fights/badlands-reads.ts";
import { MonsterList } from "@/web/features/fights/monster-list.tsx";

export async function generateMetadata({
  params,
}: PageProps<"/badlands/[mode]">): Promise<Metadata> {
  const mode = FIGHT_MODE.safeParse((await params).mode).data;
  return await pageMetadata((t) =>
    t(mode === undefined ? "fights.badlands" : `fights.modes.${mode}.name`),
  );
}

export default async function FightModePage({
  params,
}: PageProps<"/badlands/[mode]">): Promise<JSX.Element> {
  const [{ mode: written }, view] = await Promise.all([params, enterBadlands()]);
  const mode = FIGHT_MODE.safeParse(written).data;
  if (mode === undefined) {
    notFound();
  }
  return <MonsterList mode={mode} view={view} />;
}
