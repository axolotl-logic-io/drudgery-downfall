import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { MONSTER_INK } from "@/web/features/fights/monster-art-classes.ts";
import { MonsterArtCredit } from "@/web/features/fights/monster-art-credit.tsx";
import { type SkirmishFact, SkirmishFacts } from "@/web/features/skirmishes/skirmish-facts.tsx";

/** The way into a skirmish: its monster on one side, and what to do on the other. */
function SkirmishPoster({
  monster,
  about,
  heading,
  facts,
  children,
}: {
  readonly monster: Monster;
  /** What to know about the monster, under its name. */
  readonly about: ReactNode;
  readonly heading: string;
  readonly facts: readonly SkirmishFact[];
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-page-start grid flex-1 max-lg:content-start lg:grid-cols-skirmish-entry">
        <div
          className={mergeClasses(
            "-mx-4 flex flex-col items-center justify-center gap-4 px-4 py-6 sm:-mx-6 lg:ms-page-bleed lg:me-0 lg:gap-6 lg:px-6 lg:py-10",
            MONSTER_INK,
          )}
        >
          <div className="size-28 lg:size-64">
            <MonsterArt monster={monster} />
          </div>
          <p className="text-center font-display text-poster-name-phone lg:text-poster-name">
            {monster.name}
          </p>
          {about}
        </div>
        <Stack className="justify-center py-6 lg:py-11 lg:ps-14" gap={4}>
          <Heading className="text-primary" size="page">
            {heading}
          </Heading>
          {children}
          <SkirmishFacts facts={facts} label={t("skirmish.factsLabel")} />
        </Stack>
      </div>
      <MonsterArtCredit />
    </div>
  );
}

export { SkirmishPoster };
