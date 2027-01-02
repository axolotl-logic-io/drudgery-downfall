import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { FightMode } from "@/shared/constants/fights.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import {
  FIGHT_STAT_SHEET_CLASSES,
  FIGHT_STAT_STACK_CLASSES,
} from "@/web/features/fights/fight-classes.ts";
import { MonsterAttackStat, MonsterPrizeStat } from "@/web/features/fights/monster-details.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

function FightStatSheet({
  monster,
  mode,
  hitPoints = false,
}: {
  readonly monster: Monster;
  readonly mode: FightMode;
  readonly hitPoints?: boolean;
}): JSX.Element {
  const t = useTranslations();
  return (
    <dl className={mergeClasses("mt-2", FIGHT_STAT_SHEET_CLASSES)}>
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
      <MonsterAttackStat mode={mode} monster={monster} />
      <MonsterPrizeStat monster={monster} />
    </dl>
  );
}

export { FightStatSheet };
