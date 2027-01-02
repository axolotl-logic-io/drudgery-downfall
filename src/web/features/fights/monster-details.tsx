import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { FightMode } from "@/shared/constants/fights.ts";
import { attackRules } from "@/web/features/fights/attack-rules.ts";
import { FIGHT_STAT_STACK_CLASSES } from "@/web/features/fights/fight-classes.ts";

function MonsterAttackStat({
  monster,
  mode,
}: {
  readonly monster: Monster;
  readonly mode: FightMode;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div className={FIGHT_STAT_STACK_CLASSES}>
      <dt>{t("fights.attackLabel")}</dt>
      <dd>
        {attackRules(t, monster, mode).map((rule) => (
          <p key={rule}>{rule}</p>
        ))}
      </dd>
    </div>
  );
}

function MonsterPrizeStat({ monster }: { readonly monster: Monster }): JSX.Element {
  const t = useTranslations();
  return (
    <div className={FIGHT_STAT_STACK_CLASSES}>
      <dt>{t("fights.prizeLabel")}</dt>
      <dd>{t("fights.prizeEach", { gold: monster.prize })}</dd>
    </div>
  );
}

export { MonsterAttackStat, MonsterPrizeStat };
