import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { Translate } from "@/i18n/translate.ts";
import { checkOffDamage, wordDamage } from "@/rules/features/fights/monsters.ts";
import { fightMode, type SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Heading } from "@/web/base/typography.tsx";
import {
  FIGHT_STAT_SHEET_CLASSES,
  FIGHT_STAT_STACK_CLASSES,
} from "@/web/features/fights/fight-classes.ts";
import { MonsterAttackStat, MonsterPrizeStat } from "@/web/features/fights/monster-details.tsx";
import { MonsterMeter } from "@/web/features/fights/monster-meter.tsx";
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

/** The monster, which empties as it is hurt, and what is left of it. */
function SkirmishMonster({
  view: { monster, hitPointsLeft },
}: {
  readonly view: Pick<SkirmishView, "monster" | "hitPointsLeft">;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div className="flex items-center gap-4 @fight-columns:flex-col @fight-columns:gap-2 @fight-columns:text-center">
      <div className="size-26 shrink-0 @fight-columns:size-52">
        <MonsterMeter hitPointsLeft={hitPointsLeft} monster={monster} />
      </div>
      <div className="min-w-0">
        <Heading as="h3" className="font-display font-normal" size="page">
          {monster.name}
        </Heading>
        <p className="tabular-nums">
          <strong className="text-health">{formatAmount(hitPointsLeft)}</strong>{" "}
          <span className="text-muted">
            {t("skirmish.hitPointsOf", { total: monster.hitPoints })}
          </span>
        </p>
      </div>
    </div>
  );
}

/** How much the monster and the reader's work deal, what it is worth, and who hosts a guest. */
function SkirmishStats({
  view,
  hostName,
  isDead,
}: {
  readonly view: Pick<SkirmishView, "monster" | "schedule">;
  /** Leave it out for the host. */
  readonly hostName: string | undefined;
  /** Whether the reader is dead, so that their work does nothing. */
  readonly isDead: boolean;
}): JSX.Element {
  const t = useTranslations();
  const { monster } = view;
  return (
    <div className="@container border-y border-line-row py-3">
      <dl className={mergeClasses(FIGHT_STAT_SHEET_CLASSES, "gap-x-4 gap-y-1 text-base")}>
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
        <MonsterAttackStat mode={fightMode(view)} monster={monster} />
        <MonsterPrizeStat monster={monster} />
        {hostName !== undefined && (
          <div className={FIGHT_STAT_STACK_CLASSES}>
            <dt>{t("skirmish.hostLabel")}</dt>
            <dd>{hostName}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export { SkirmishMonster, SkirmishStats };
