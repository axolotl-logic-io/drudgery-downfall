import type { ComponentProps, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { MONSTERS } from "@/data/features/fights/monsters.ts";
import { MonsterAttackStat } from "@/web/features/fights/monster-details.tsx";

function Attacks({ mode }: Pick<ComponentProps<typeof MonsterAttackStat>, "mode">): JSX.Element {
  return (
    <dl className="flex flex-col gap-4">
      {MONSTERS.map((monster) => (
        <MonsterAttackStat key={monster.id} mode={mode} monster={monster} />
      ))}
    </dl>
  );
}

const meta = preview.meta({
  component: MonsterAttackStat,
});

export const LiveAttacks = meta.story({ render: () => <Attacks mode="live" /> });

export const CorrespondenceAttacks = meta.story({
  render: () => <Attacks mode="correspondence" />,
});
