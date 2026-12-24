import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import {
  LockedCard,
  MonsterCard,
} from "@/components/features/fights/monster-card.tsx";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import {
  FIGHT_ID,
  type FightInProgress,
} from "@/domain/features/fights/fight.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  GLUTTON,
  GNOME,
  TROGLODYTE,
} from "../../../../tests/shared/fight-view-test-kit.ts";

const FIGHT: FightInProgress = {
  id: FIGHT_ID.parse("11111111-1111-4111-8111-111111111113"),
  monster: GLUTTON,
  hitPointsLeft: 5,
  wordsToday: 0,
  checkOffsToday: 2,
  healingToday: 6,
};

function listFrame(Story: ComponentType): JSX.Element {
  return (
    <ul className="grid">
      <Story />
    </ul>
  );
}

// One circle's card in the Badlands: an unlocked monster, or a padlock.
const meta = preview.meta({
  component: MonsterCard,
  args: {
    row: {
      monster: GLUTTON,
      locked: false,
      slayings: undefined,
      mastery: 0,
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
      slayings: { count: 4, date: "2026-12-16" },
      mastery: 4,
    },
  },
});

export const Blocked = meta.story({ args: { reason: FIGHTS_COPY.noHealth } });

// While the fight is being saved.
export const Starting = meta.story({ args: { busy: true, starting: true } });

export const Fighting = meta.story({ args: { fight: FIGHT } });

export const FightingAnother = meta.story({
  args: {
    row: {
      monster: TROGLODYTE,
      locked: false,
      slayings: undefined,
      mastery: 0,
    },
    fight: FIGHT,
  },
});

export const Locked = meta.story({
  render: () => <LockedCard circle={TROGLODYTE.circle} />,
});
