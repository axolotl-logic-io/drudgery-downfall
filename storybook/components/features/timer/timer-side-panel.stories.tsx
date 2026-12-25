import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { TimerSidePanel } from "@/components/features/timer/timer-side-panel.tsx";

// The Timer panel at the header's right, with the timer's controls.
const meta = preview.meta({
  component: TimerSidePanel,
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

export const SitePanel = meta.story({});
