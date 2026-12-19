import { MONSTERS } from "@/shared/domain/fights/monsters.ts";
import { MonsterArt } from "@/shared/presentation/fights/monster-art.tsx";
import {
  MonsterAttackStat,
  MonsterAttacks,
  MonsterBadge,
  MonsterBadgeDrawing,
  MonsterDetails,
  MonsterMedallion,
  UnlockCircle,
} from "@/shared/presentation/fights/monster-details.tsx";
import preview from "../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Presentation/Fights/Monster",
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

export const Art = meta.story({
  render: () => (
    <ul className="grid grid-cols-3 gap-4">
      {MONSTERS.map((monster) => (
        <li className="flex flex-col items-center gap-2" key={monster.id}>
          <span className="size-16">
            <MonsterArt label={monster.name} monster={monster} />
          </span>
          <span className="flex items-center gap-1 text-sm">
            <MonsterArt layout="feedback" monster={monster} />
            {monster.name}
          </span>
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
      {MONSTERS.map((monster) => (
        <MonsterMedallion
          key={`small-${monster.id}`}
          monster={monster}
          showBadge={false}
          small={true}
        />
      ))}
    </div>
  ),
});

export const Badges = meta.story({
  render: () => (
    <div className="flex items-center gap-6">
      {MONSTERS.map((monster) => (
        <span className="relative size-10" key={monster.id}>
          <MonsterBadge monster={monster} />
        </span>
      ))}
      {MONSTERS.map((monster) => (
        <MonsterBadgeDrawing
          badge={monster.badge}
          className="size-6"
          key={`drawing-${monster.id}`}
        />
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
