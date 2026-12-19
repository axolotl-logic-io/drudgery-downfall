import { MONSTERS } from "@/shared/domain/fights/monsters.ts";
import { MonsterArt } from "@/shared/presentation/fights/monster-art.tsx";
import preview from "../../../../.storybook/preview.tsx";

// A monster's drawing, which a name or a feedback icon labels.
const meta = preview.meta({
  title: "Presentation/Fights/Monster Art",
  component: MonsterArt,
  tags: ["autodocs"],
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

export const Tile = meta.story({
  render: () => (
    <ul className="flex flex-wrap gap-4">
      {MONSTERS.map((monster) => (
        <li
          className="relative size-24 rounded-box border border-line"
          key={monster.id}
        >
          <MonsterArt layout="tile" monster={monster} />
        </li>
      ))}
    </ul>
  ),
});
