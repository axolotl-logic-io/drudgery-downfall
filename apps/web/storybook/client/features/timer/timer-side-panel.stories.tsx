import type { ComponentType, JSX } from "react";
import { TimerContext } from "@/client/features/timer/account-timer-context.ts";
import { TimerSidePanel } from "@/client/features/timer/timer-side-panel.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  startTimer,
  TRAIL_ACCOUNT,
  TRAIL_SCHEDULE,
} from "../../../fixtures/timer.ts";

function signedIn(Story: ComponentType): JSX.Element {
  return (
    <TimerContext
      value={{
        account: TRAIL_ACCOUNT,
        schedule: TRAIL_SCHEDULE,
        history: [],
        start: startTimer,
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
  tags: ["autodocs"],
  decorators: [signedIn],
});

export const SitePanel = meta.story({});
