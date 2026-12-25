import type { JSX } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { FIGHT_STAT_SHEET_CLASSES } from "@/components/features/fights/fight-classes.ts";
import { MonsterAttackStat } from "@/components/features/fights/monster-details.tsx";
import { HealthMeter } from "@/components/features/health/health-meter.tsx";
import {
  VitalLabel,
  VitalRows,
  VitalValue,
} from "@/components/features/health/vital-rows.tsx";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { formatAmount, formatCount } from "@/copy/shared/count.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

function FightStatSheet({
  monster,
  hitPoints = false,
  slayings,
  className,
}: {
  readonly monster: Monster;
  readonly hitPoints?: boolean;
  readonly slayings?: number;
  readonly className?: string;
}): JSX.Element {
  return (
    <dl className={mergeClasses("mt-2", className, FIGHT_STAT_SHEET_CLASSES)}>
      {hitPoints === true && (
        <div>
          <dt>{FIGHTS_COPY.hitPointsLabel}</dt>
          <dd>{formatCount(monster.hitPoints)}</dd>
        </div>
      )}
      <div>
        <dt>{FIGHTS_COPY.weakAgainstLabel}</dt>
        <dd>{FIGHTS_COPY.weakness(monster)}</dd>
      </div>
      <MonsterAttackStat monster={monster} />
      {slayings !== undefined && (
        <div>
          <dt>{FIGHTS_COPY.slainLabel}</dt>
          <dd>{formatCount(slayings)}</dd>
        </div>
      )}
    </dl>
  );
}

function FightHitPoints({
  monster,
  hitPointsLeft,
}: Pick<FightInProgress, "monster" | "hitPointsLeft">): JSX.Element {
  return (
    <VitalRows compact={true}>
      <VitalLabel compact={true}>
        <Icon name="heart" tone="health" />
        {FIGHTS_COPY.hitPointsLabel}
      </VitalLabel>
      <HealthMeter
        aria-label={FIGHTS_COPY.meter(monster)}
        max={monster.hitPoints}
        min={0}
        value={hitPointsLeft}
      />
      <VitalValue>
        <strong className="text-health">{formatAmount(hitPointsLeft)}</strong>{" "}
        <span className="text-muted">
          {FIGHTS_COPY.outOf(monster.hitPoints)}
        </span>
      </VitalValue>
    </VitalRows>
  );
}

export { FightHitPoints, FightStatSheet };
