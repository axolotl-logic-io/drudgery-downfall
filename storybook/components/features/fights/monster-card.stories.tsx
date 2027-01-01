import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { GLUTTON, GNOME, TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { Button } from "@/web/base/button.tsx";
import { LockedCard, MonsterCard } from "@/web/features/fights/monster-card.tsx";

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
    mode: "correspondence",
    action: (
      <Button attached={true} variant="secondary">
        {t("fights.fight")}
      </Button>
    ),
    note: undefined,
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
    action: undefined,
    note: t(`fights.requiredWork.${GLUTTON.weakness}`, { monster: GLUTTON.name }),
  },
});

export const Live = meta.story({ args: { mode: "live" } });

export const Locked = meta.story({
  render: () => <LockedCard circle={TROGLODYTE.circle} />,
});
