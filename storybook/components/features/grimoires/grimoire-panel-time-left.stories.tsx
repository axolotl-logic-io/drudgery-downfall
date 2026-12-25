import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { ON_BREAK, stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { GrimoirePanelTimeLeft } from "@/components/features/grimoires/grimoire-panel-time-left.tsx";

const meta = preview.meta({
  component: GrimoirePanelTimeLeft,
  beforeEach: stopClock,
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <div className="flex">
        <Story />
      </div>
    ),
  ],
});

export const Working = meta.story({ decorators: [withTimer(WORKING)] });

export const OnBreak = meta.story({ decorators: [withTimer(ON_BREAK)] });

export const NoTimer = meta.story({ decorators: [withTimer()] });
