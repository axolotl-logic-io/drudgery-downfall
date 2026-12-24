import type { JSX } from "react";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

function MonsterAttackStat({
  monster,
}: {
  readonly monster: Monster;
}): JSX.Element {
  return (
    <div>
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
    <span className="border-medallion block size-13 shrink-0 rounded-full border-line bg-background p-2 text-foreground">
      <MonsterArt monster={monster} />
    </span>
  );
}

export { MonsterAttackStat, MonsterMedallion };
