import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { Button } from "@/client/base/button.tsx";
import { FightPortrait } from "@/client/features/fights/fight-portrait.tsx";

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
      {t("fights.flee")}
    </Button>
  );
}

const meta = preview.meta({
  component: FightPortrait,
  args: { monster: GLUTTON, variant: "sheet" },
});

export const CanFlee = meta.story({
  args: { children: fleeButton(false) },
  decorators: [cardFrame],
});

export const Fleeing = meta.story({
  args: { children: fleeButton(true) },
  decorators: [cardFrame],
});

export const WithoutButton = meta.story({
  decorators: [cardFrame],
});

export const Result = meta.story({
  args: { variant: "result" },
  decorators: [cardFrame],
});
