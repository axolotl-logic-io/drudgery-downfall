import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { TimerContext } from "@/client/features/timer/account-timer-context.ts";
import { TimerSidePanel } from "@/client/features/timer/timer-side-panel.tsx";
import { TimerTrailTools } from "@/client/features/timer/timer-trail-tools.tsx";
import { USER_ID } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import preview from "../../../.storybook/preview.tsx";

const ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000921");
const OTHER_ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000922");
const SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.parse("2026-04-12T14:00:00Z"),
};
const startTimer = fn((schedule: TimerSchedule) => Promise.resolve(schedule));

function signedIn(Story: ComponentType): JSX.Element {
  return (
    <TimerContext
      value={{
        account: ACCOUNT,
        schedule: SCHEDULE,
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
  title: "Features/Timer/Timer Tools",
  component: TimerTrailTools,
  tags: ["autodocs"],
  decorators: [signedIn],
  args: { schedule: SCHEDULE },
});

export const OwnTimer = meta.story({});

export const LinkedTimer = meta.story({ args: { account: ACCOUNT } });

export const VisitingTimer = meta.story({ args: { account: OTHER_ACCOUNT } });

export const SitePanel = meta.story({
  render: () => <TimerSidePanel kind="site-timer" />,
});

export const PanelWithContent = meta.story({
  render: () => (
    <TimerSidePanel kind="timer">
      <p className="px-2 text-muted text-sm">
        The Timer page puts its own tools here.
      </p>
    </TimerSidePanel>
  ),
});
