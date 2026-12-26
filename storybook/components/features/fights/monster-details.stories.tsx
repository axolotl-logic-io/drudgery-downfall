import preview from "#.storybook/preview.tsx";
import {
  MonsterAttackStat,
  MonsterMedallion,
} from "@/client/features/fights/monster-details.tsx";
import { MONSTERS } from "@/data/features/fights/monsters.ts";

const meta = preview.meta({
  component: MonsterMedallion,
});

export const Medallions = meta.story({
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {MONSTERS.map((monster) => (
        <MonsterMedallion key={monster.id} monster={monster} />
      ))}
    </div>
  ),
});

export const Attacks = meta.story({
  render: () => (
    <dl className="flex flex-col gap-4">
      {MONSTERS.map((monster) => (
        <MonsterAttackStat key={monster.id} monster={monster} />
      ))}
    </dl>
  ),
});
