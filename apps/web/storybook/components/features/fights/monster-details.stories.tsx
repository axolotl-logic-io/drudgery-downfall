import {
  MonsterAttackStat,
  MonsterMedallion,
} from "@/components/features/fights/monster-details.tsx";
import { MONSTERS } from "@/data/features/fights/monsters.ts";
import preview from "../../../../.storybook/preview.tsx";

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
