import preview from "#.storybook/preview.tsx";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
import { MONSTERS } from "@/data/features/fights/monsters.ts";

// A monster's drawing, which a name or a feedback icon labels.
const meta = preview.meta({
  component: MonsterArt,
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
            <MonsterArt variant="feedback" monster={monster} />
            {monster.name}
          </span>
        </li>
      ))}
    </ul>
  ),
});
