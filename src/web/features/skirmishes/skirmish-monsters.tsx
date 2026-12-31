"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { BadlandsView } from "@/shared/features/fights/badlands-view.ts";
import { startSkirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Icon } from "@/web/base/icon.tsx";
import { MonsterCard } from "@/web/features/fights/monster-card.tsx";
import { MonsterSection } from "@/web/features/fights/monster-section.tsx";
import { FleeButton } from "@/web/features/skirmishes/flee-button.tsx";
import { useSkirmishFlee } from "@/web/features/skirmishes/use-skirmish-flee.ts";

type SkirmishesView = Pick<BadlandsView, "skirmish" | "needsHealing" | "skirmishMonsters">;

function SkirmishMonsterCard({
  row,
  view: { skirmish, needsHealing },
}: {
  readonly row: BestiaryRow;
  readonly view: SkirmishesView;
}): JSX.Element {
  const t = useTranslations();
  const { monster } = row;
  const { busy, flee, headingRef } = useSkirmishFlee(skirmish);
  const isFighting = skirmish?.monster.id === monster.id;
  return (
    <MonsterCard
      row={row}
      fighting={
        isFighting
          ? { label: t("skirmish.fightingLabel"), hitPointsLeft: skirmish.hitPointsLeft }
          : undefined
      }
      headingRef={headingRef}
      highlight={
        monster.skirmish !== undefined && (
          <p className="mt-1 flex gap-1.5 font-semibold text-experience">
            <Icon name="people" />
            {t("skirmish.suggestedFightersCount", { count: monster.skirmish.suggestedFighters })}
          </p>
        )
      }
      note={
        skirmish === undefined || isFighting
          ? undefined
          : { children: t("skirmish.finishFirst", { monster: skirmish.monster.name }) }
      }
      action={
        <>
          {isFighting && (
            <FleeButton attached={true} busy={busy} onFlee={flee} skirmish={skirmish} />
          )}
          {skirmish === undefined && !needsHealing && (
            <Link
              href={startSkirmishPath(monster.id)}
              {...buttonAppearance({
                attached: true,
                variant: "secondary",
                label: t("skirmish.startNamed", { monster: monster.name }),
              })}
            >
              {t("skirmish.start")}
            </Link>
          )}
        </>
      }
    />
  );
}

function SkirmishMonsters({ view }: { readonly view: SkirmishesView }): JSX.Element {
  const t = useTranslations();
  return (
    <MonsterSection
      title={t("skirmish.monstersLabel")}
      hint={t("skirmish.monstersHint")}
      monsters={view.skirmishMonsters}
      card={(row) => <SkirmishMonsterCard key={row.monster.id} row={row} view={view} />}
    />
  );
}

export { SkirmishMonsters };
