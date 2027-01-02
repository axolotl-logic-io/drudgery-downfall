import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { Translate } from "@/i18n/translate.ts";
import { checkOffDamage, wordDamage } from "@/rules/features/fights/monsters.ts";
import { fightMode, type SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { Card, CardBody } from "@/web/base/card.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Heading } from "@/web/base/typography.tsx";
import {
  FIGHT_STAT_SHEET_CLASSES,
  FIGHT_STAT_STACK_CLASSES,
} from "@/web/features/fights/fight-classes.ts";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { MONSTER_INK } from "@/web/features/fights/monster-art-classes.ts";
import { MonsterAttackStat, MonsterPrizeStat } from "@/web/features/fights/monster-details.tsx";
import { HealthMeter } from "@/web/features/health/health-meter.tsx";
import { formatAmount } from "@/web/shared/utils/count.ts";

/** How many new words the page measures an essay monster's damage by. */
const WORDS_MEASURED = 100;

/** How much the work that hurts the monster hurts it. */
function weaknessDamage(t: Translate, monster: Monster): string {
  return monster.weakness === "essay-words"
    ? t("fights.damageFrom.essay-words", {
        damage: wordDamage(monster, WORDS_MEASURED),
        words: WORDS_MEASURED,
      })
    : t("fights.damageFrom.any-check-off", { damage: checkOffDamage(monster) });
}

/** The monster, what is left of it, and how much it and the reader's work deal. */
function SkirmishMonster({
  view,
  isDead,
}: {
  readonly view: Pick<SkirmishView, "monster" | "schedule" | "hitPointsLeft">;
  /** Whether the reader is dead, so that their work does nothing. */
  readonly isDead: boolean;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const { monster, hitPointsLeft } = view;
  const mode = fightMode(view);
  return (
    <div className="@container">
      <Card aria-labelledby={headingId} className="grid overflow-hidden @xl:grid-cols-row-leading">
        <div className={mergeClasses("grid place-items-center p-4", MONSTER_INK)}>
          <div className="size-48 @xl:size-56">
            <MonsterArt monster={monster} />
          </div>
        </div>
        <CardBody className="@container flex flex-col justify-center p-4">
          {/* The band of a correspondence fight has the kind of fight as its heading. */}
          {mode === "live" && <p className="text-muted">{t("fights.modes.live.name")}</p>}
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <Heading className="wrap-anywhere text-primary" id={headingId} size="page">
              {monster.name}
            </Heading>
            <p className="whitespace-nowrap text-lg tabular-nums">
              <strong className="text-2xl text-health">{formatAmount(hitPointsLeft)}</strong>{" "}
              <span className="text-muted">{t("fights.outOf", { total: monster.hitPoints })}</span>
            </p>
          </div>
          <div className="mt-2 [--health-meter-height:--spacing(5)]">
            <HealthMeter
              aria-label={t("fights.meter", { monster: monster.name })}
              max={monster.hitPoints}
              min={0}
              value={hitPointsLeft}
            />
          </div>
          <dl className={mergeClasses("mt-4", FIGHT_STAT_SHEET_CLASSES, "gap-x-4 text-base")}>
            <div className={FIGHT_STAT_STACK_CLASSES}>
              <dt>{t("fights.weakAgainstLabel")}</dt>
              <dd>
                <p>
                  {t(`fights.weaknesses.${monster.weakness}`)}{" "}
                  <span className="whitespace-nowrap">{weaknessDamage(t, monster)}</span>
                </p>
                {isDead && <p>{t("skirmish.workIsLost")}</p>}
              </dd>
            </div>
            <MonsterAttackStat mode={mode} monster={monster} />
            <MonsterPrizeStat monster={monster} />
          </dl>
        </CardBody>
      </Card>
    </div>
  );
}

export { SkirmishMonster };
