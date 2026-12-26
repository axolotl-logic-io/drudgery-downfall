import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Icon } from "@/client/base/icon.tsx";
import { mergeClasses } from "@/client/base/merge-classes.ts";
import {
  FIGHT_STAT_SHEET_CLASSES,
  FIGHT_STAT_STACK_CLASSES,
} from "@/client/features/fights/fight-classes.ts";
import { MonsterAttackStat } from "@/client/features/fights/monster-details.tsx";
import { HealthMeter } from "@/client/features/health/health-meter.tsx";
import {
  VitalLabel,
  VitalRows,
  VitalValue,
} from "@/client/features/health/vital-rows.tsx";
import { formatAmount, formatCount } from "@/client/shared/utils/count.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

function FightStatSheet({
  monster,
  hitPoints = false,
  className,
}: {
  readonly monster: Monster;
  readonly hitPoints?: boolean;
  readonly className?: string;
}): JSX.Element {
  const t = useTranslations();
  return (
    <dl className={mergeClasses("mt-2", className, FIGHT_STAT_SHEET_CLASSES)}>
      {hitPoints === true && (
        <div>
          <dt>{t("fights.hitPointsLabel")}</dt>
          <dd>{formatCount(monster.hitPoints)}</dd>
        </div>
      )}
      <div className={FIGHT_STAT_STACK_CLASSES}>
        <dt>{t("fights.weakAgainstLabel")}</dt>
        <dd>{t(`fights.weaknesses.${monster.weakness}`)}</dd>
      </div>
      <MonsterAttackStat monster={monster} />
    </dl>
  );
}

function FightHitPoints({
  monster,
  hitPointsLeft,
}: Pick<FightInProgress, "monster" | "hitPointsLeft">): JSX.Element {
  const t = useTranslations();
  return (
    <VitalRows compact={true}>
      <VitalLabel compact={true}>
        <Icon name="heart" tone="health" />
        {t("fights.hitPointsLabel")}
      </VitalLabel>
      <HealthMeter
        aria-label={t("fights.meter", { monster: monster.name })}
        max={monster.hitPoints}
        min={0}
        value={hitPointsLeft}
      />
      <VitalValue>
        <strong className="text-health">{formatAmount(hitPointsLeft)}</strong>{" "}
        <span className="text-muted">
          {t("fights.outOf", { total: monster.hitPoints })}
        </span>
      </VitalValue>
    </VitalRows>
  );
}

export { FightHitPoints, FightStatSheet };
