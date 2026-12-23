import type { ComponentType, JSX } from "react";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";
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
      <Story />
    </TimerContext>
  );
}

// The page a timer link opens. The link's query chooses the theme, and whether
// the page shows the timer only.
const meta = preview.meta({
  component: TimerLinkPage,
  args: { query: {}, children: <p>25:00</p> },
  decorators: [signedIn],
});

export const Setup = meta.story({});

export const Running = meta.story({
  args: { running: true },
});

export const TimerOnly = meta.story({
  args: { running: true, query: { mode: "focus" } },
});
