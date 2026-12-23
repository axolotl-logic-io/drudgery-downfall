import {
  MonsterAttackStat,
  MonsterAttacks,
  MonsterDetails,
  MonsterMedallion,
  UnlockCircle,
} from "@/components/features/fights/monster-details.tsx";
import { MONSTERS } from "@/data/features/fights/monsters.ts";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: MonsterDetails,
  tags: ["autodocs"],
});

export const Details = meta.story({
  render: () => (
    <ul className="flex flex-col gap-4">
      {MONSTERS.map((monster) => (
        <li className="flex items-start gap-3" key={monster.id}>
          <MonsterMedallion monster={monster} />
          <MonsterDetails monster={monster} />
        </li>
      ))}
    </ul>
  ),
});

export const Medallions = meta.story({
  render: () => (
    <div className="flex items-center gap-3">
      {MONSTERS.map((monster) => (
        <MonsterMedallion key={monster.id} monster={monster} />
      ))}
    </div>
  ),
});

export const Stats = meta.story({
  render: () => (
    <div className="flex flex-col gap-4">
      {MONSTERS.slice(0, 2).map((monster) => (
        <div className="flex flex-col gap-2" key={monster.id}>
          <dl>
            <MonsterAttackStat monster={monster} />
          </dl>
          <div className="flex flex-wrap gap-2">
            <MonsterAttacks monster={monster} />
            <UnlockCircle circle={monster.circle} />
          </div>
        </div>
      ))}
    </div>
  ),
});
