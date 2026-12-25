import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { TimerPanel } from "@/components/features/timer/timer-panel.tsx";

const meta = preview.meta({
  component: TimerPanel,
  beforeEach: stopClock,
  decorators: [
    withTimer(WORKING),
    (Story: ComponentType): JSX.Element => (
      <div className="flex min-h-96">
        <Story />
      </div>
    ),
  ],
});

export const Working = meta.story({});
