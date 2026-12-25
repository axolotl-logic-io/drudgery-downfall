import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import {
  startTimer,
  stopTimer,
  TRAIL_ACCOUNT,
  TRAIL_SCHEDULE,
} from "#storybook/shared/timer.ts";
import { TimerSidePanel } from "@/components/features/timer/timer-side-panel.tsx";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";

function signedIn(Story: ComponentType): JSX.Element {
  return (
    <TimerContext
      value={{
        account: TRAIL_ACCOUNT,
        schedule: TRAIL_SCHEDULE,
        history: [],
        start: startTimer,
        stop: stopTimer,
      }}
    >
      <div className="flex min-h-96">
        <Story />
      </div>
    </TimerContext>
  );
}

// The Timer panel at the header's right, with the timer's controls.
const meta = preview.meta({
  component: TimerSidePanel,
  decorators: [signedIn],
});

export const SitePanel = meta.story({});
