import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  GLUTTON,
  GNOME,
  TROGLODYTE,
} from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import {
  LockedCard,
  MonsterCard,
} from "@/components/features/fights/monster-card.tsx";
import {
  FIGHT_ID,
  type FightInProgress,
} from "@/domain/features/fights/fight.ts";

const FIGHT: FightInProgress = {
  id: FIGHT_ID.parse("11111111-1111-4111-8111-111111111113"),
  monster: GLUTTON,
  hitPointsLeft: 5,
};

const MANY_SLAYINGS = 1234;

function listFrame(Story: ComponentType): JSX.Element {
  return (
    <ul className="grid">
      <Story />
    </ul>
  );
}

const meta = preview.meta({
  component: MonsterCard,
  args: {
    row: {
      monster: GLUTTON,
      locked: false,
      slayings: 0,
    },
    fight: undefined,
    reason: undefined,
    onFight: fn(),
    busy: false,
    starting: false,
  },
  decorators: [listFrame],
});

export const Available = meta.story({});

export const SlainBefore = meta.story({
  args: {
    row: {
      monster: GNOME,
      locked: false,
      slayings: 4,
    },
  },
});

export const SlainManyTimes = meta.story({
  args: {
    row: {
      monster: TROGLODYTE,
      locked: false,
      slayings: MANY_SLAYINGS,
    },
  },
});

export const Blocked = meta.story({
  args: {
    reason: t(`fights.requiredWork.${GLUTTON.weakness}`, {
      monster: GLUTTON.name,
    }),
  },
});

export const Starting = meta.story({ args: { busy: true, starting: true } });

export const Fighting = meta.story({ args: { fight: FIGHT } });

export const FightingAnother = meta.story({
  args: {
    row: {
      monster: TROGLODYTE,
      locked: false,
      slayings: 0,
    },
    fight: FIGHT,
  },
});

export const Locked = meta.story({
  render: () => <LockedCard circle={TROGLODYTE.circle} />,
});
