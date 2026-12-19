import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { TimerContext } from "@/client/features/timer/account-timer-context.ts";
import {
  TimerSettings,
  TimerSetup,
} from "@/client/features/timer/timer-setup.tsx";
import { USER_ID } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import preview from "../../../../.storybook/preview.tsx";

const ACCOUNT_ID = USER_ID.parse("00000000-0000-4000-8000-000000000801");
const MINUTE_MS = 60_000;
const ELAPSED_MINUTES = 10;
const FIXED_NOW_MS = Date.parse("2026-04-12T14:30:00Z");

function fixedClock(): number {
  return FIXED_NOW_MS;
}

const ACTIVE_SCHEDULE: TimerSchedule = {
  workMinutes: 45,
  breakMinutes: 10,
  startMs: FIXED_NOW_MS - ELAPSED_MINUTES * MINUTE_MS,
};

const startTimer = fn((schedule: TimerSchedule) => Promise.resolve(schedule));
const startSettings = fn();
const joinGlobal = fn();

const meta = preview.meta({
  title: "Features/Timer/Timer Setup",
  component: TimerSetup,
  parameters: {
    layout: "padded",
  },
  args: {
    clock: fixedClock,
  },
});

export const SignedIn = meta.story({
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <TimerContext
        value={{
          account: ACCOUNT_ID,
          schedule: undefined,
          history: [],
          start: startTimer,
        }}
      >
        <Story />
      </TimerContext>
    ),
  ],
});

export const WithActiveSchedule = meta.story({
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <TimerContext
        value={{
          account: ACCOUNT_ID,
          schedule: ACTIVE_SCHEDULE,
          history: [
            { schedule: ACTIVE_SCHEDULE, fromMs: ACTIVE_SCHEDULE.startMs },
          ],
          start: startTimer,
        }}
      >
        <Story />
      </TimerContext>
    ),
  ],
});

export const Visitor = meta.story({});

export const Settings = meta.story({
  render: () => (
    <TimerSettings
      clock={fixedClock}
      onJoinGlobal={joinGlobal}
      onStart={startSettings}
      schedule={ACTIVE_SCHEDULE}
    />
  ),
});
