import type { JSX } from "react";
import { Medallion } from "@/components/base/medallion.tsx";
import { FIGHT_STAT_STACK_CLASSES } from "@/components/features/fights/fight-classes.ts";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

function MonsterAttackStat({
  monster,
}: {
  readonly monster: Monster;
}): JSX.Element {
  return (
    <div className={FIGHT_STAT_STACK_CLASSES}>
      <dt>{FIGHTS_COPY.attackLabel}</dt>
      <dd>
        {FIGHTS_COPY.attackRules(monster).map((rule) => (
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
