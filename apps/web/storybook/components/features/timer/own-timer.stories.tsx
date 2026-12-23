import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { OwnTimer } from "@/components/features/timer/own-timer.tsx";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";
import preview from "../../../../.storybook/preview.tsx";

const ACCOUNT_ID = USER_ID.parse("00000000-0000-4000-8000-000000000813");
const MINUTE_MS = 60_000;
const ELAPSED_MINUTES = 8;
const ACTIVE_SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.now() - ELAPSED_MINUTES * MINUTE_MS,
};
const startTimer = fn((schedule: TimerSchedule) => Promise.resolve(schedule));

// The Timer page's body, for an account with and without a running timer.
const meta = preview.meta({
  component: OwnTimer,
});

export const Running = meta.story({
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

export const Idle = meta.story({});
