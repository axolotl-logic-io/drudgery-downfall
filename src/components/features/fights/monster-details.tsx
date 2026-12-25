import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Medallion } from "@/components/base/medallion.tsx";
import { attackRules } from "@/components/features/fights/attack-rules.ts";
import { FIGHT_STAT_STACK_CLASSES } from "@/components/features/fights/fight-classes.ts";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
import type { Monster } from "@/domain/features/fights/monsters.ts";

function MonsterAttackStat({
  monster,
}: {
  readonly monster: Monster;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div className={FIGHT_STAT_STACK_CLASSES}>
      <dt>{t("fights.attackLabel")}</dt>
      <dd>
        {attackRules(t, monster).map((rule) => (
          <p key={rule}>{rule}</p>
        ))}
      </dd>
    </div>
  );
}

function MonsterMedallion({
  monster,
}: {
  readonly monster: Monster;
}): JSX.Element {
  return (
    <Medallion>
      <MonsterArt monster={monster} />
    </Medallion>
  );
}

export { MonsterAttackStat, MonsterMedallion };
