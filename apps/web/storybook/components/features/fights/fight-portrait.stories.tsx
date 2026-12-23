import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { FightPortrait } from "@/components/features/fights/fight-portrait.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { GLUTTON } from "../../../fixtures/monsters.ts";

// A card's height, which a portrait beside a stat sheet takes.
function cardFrame(Story: ComponentType): JSX.Element {
  return (
    <div className="flex min-h-48">
      <Story />
    </div>
  );
}

// A monster's drawing, as each fight card sets it.
const meta = preview.meta({
  component: FightPortrait,
  tags: ["autodocs"],
  args: {
    monster: GLUTTON,
    showStatSheet: true,
    result: false,
    canFlee: false,
    busy: false,
    flee: fn(),
  },
});

export const BesideStatSheet = meta.story({ decorators: [cardFrame] });

export const CanFlee = meta.story({
  args: { canFlee: true },
  decorators: [cardFrame],
});

export const Fleeing = meta.story({
  args: { canFlee: true, busy: true },
  decorators: [cardFrame],
});

export const Stretched = meta.story({
  args: { stretch: true },
  decorators: [cardFrame],
});

export const Plain = meta.story({ args: { showStatSheet: false } });

export const Result = meta.story({
  args: { showStatSheet: false, result: true },
});
