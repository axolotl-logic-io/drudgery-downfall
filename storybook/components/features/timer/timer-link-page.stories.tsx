import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import {
  startTimer,
  stopTimer,
  TRAIL_ACCOUNT,
  TRAIL_SCHEDULE,
} from "#storybook/shared/timer.ts";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";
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
      <Story />
    </TimerContext>
  );
}

// The page of a timer link that names no timer. The link's query chooses whether the page shows
// the timer only.
const meta = preview.meta({
  component: TimerLinkPage,
  args: { query: {}, children: <p>25:00</p> },
  decorators: [signedIn],
});

export const Setup = meta.story({});

export const TimerOnly = meta.story({
  args: { query: { mode: "focus" } },
});
