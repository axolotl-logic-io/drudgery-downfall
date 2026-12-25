import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { Button } from "@/components/base/button.tsx";
import { FightPortrait } from "@/components/features/fights/fight-portrait.tsx";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";

// A card's height, which a portrait beside a stat sheet takes.
function cardFrame(Story: ComponentType): JSX.Element {
  return (
    <div className="flex min-h-48">
      <Story />
    </div>
  );
}

function fleeButton(isFleeing: boolean): JSX.Element {
  return (
    <Button attached={true} busy={isFleeing} variant="secondary">
      {FIGHTS_COPY.flee}
    </Button>
  );
}

// A monster's drawing, as each fight card sets it.
const meta = preview.meta({
  component: FightPortrait,
  args: { monster: GLUTTON, variant: "sheet" },
});

export const BesideStatSheet = meta.story({ decorators: [cardFrame] });

export const CanFlee = meta.story({
  args: { children: fleeButton(false) },
  decorators: [cardFrame],
});

export const Fleeing = meta.story({
  args: { children: fleeButton(true) },
  decorators: [cardFrame],
});

export const Stretched = meta.story({
  args: { variant: "badlands" },
  decorators: [cardFrame],
});

export const Result = meta.story({ args: { variant: "result" } });
