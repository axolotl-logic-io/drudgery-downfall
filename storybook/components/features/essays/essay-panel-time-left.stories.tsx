import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { ON_BREAK, stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { EssayPanelTimeLeft } from "@/components/features/essays/essay-panel-time-left.tsx";

const meta = preview.meta({
  component: EssayPanelTimeLeft,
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
