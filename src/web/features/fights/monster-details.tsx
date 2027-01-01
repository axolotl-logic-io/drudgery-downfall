import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import { isSkirmishMonster } from "@/rules/features/fights/monsters.ts";
import { Medallion } from "@/web/base/medallion.tsx";
import { attackRules } from "@/web/features/fights/attack-rules.ts";
import { FIGHT_STAT_STACK_CLASSES } from "@/web/features/fights/fight-classes.ts";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";

function MonsterAttackStat({ monster }: { readonly monster: Monster }): JSX.Element {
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

function MonsterPrizeStat({ monster }: { readonly monster: Monster }): JSX.Element {
  const t = useTranslations();
  return (
    <div className={FIGHT_STAT_STACK_CLASSES}>
      <dt>{t("fights.prizeLabel")}</dt>
      <dd>
        {t(isSkirmishMonster(monster) ? "fights.prizeEach" : "fights.prize", { ...monster.prize })}
      </dd>
    </div>
  );
}

function MonsterMedallion({ monster }: { readonly monster: Monster }): JSX.Element {
  return (
    <Medallion>
      <MonsterArt monster={monster} />
    </Medallion>
  );
}

export { MonsterAttackStat, MonsterMedallion, MonsterPrizeStat };
