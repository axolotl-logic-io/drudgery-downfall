import type { ComponentType, JSX } from "react";
import { TimerContext } from "@/client/features/timer/account-timer-context.ts";
import { TimerTrailTools } from "@/client/features/timer/timer-trail-tools.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  startTimer,
  TRAIL_ACCOUNT,
  TRAIL_OTHER_ACCOUNT,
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

// The Timer page's trail tools: a side panel to start a new timer, share
// this one, and pick its sounds.
const meta = preview.meta({
  title: "Features/Timer/Timer Trail Tools",
  component: TimerTrailTools,
  tags: ["autodocs"],
  decorators: [signedIn],
  args: { schedule: TRAIL_SCHEDULE },
});

export const OwnTimer = meta.story({});

export const LinkedTimer = meta.story({ args: { account: TRAIL_ACCOUNT } });

export const VisitingTimer = meta.story({
  args: { account: TRAIL_OTHER_ACCOUNT },
});
