import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import {
  SHARED_TIMER_SCHEDULE,
  startTimer,
  stopTimer,
} from "#storybook/shared/timer.ts";
import { OwnTimer } from "@/components/features/timer/own-timer.tsx";
import { USER_ID } from "@/domain/shared/ids.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";

const ACCOUNT_ID = USER_ID.parse("00000000-0000-4000-8000-000000000813");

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
          schedule: SHARED_TIMER_SCHEDULE,
          history: [
            {
              schedule: SHARED_TIMER_SCHEDULE,
              fromMs: SHARED_TIMER_SCHEDULE.startMs,
            },
          ],
          start: startTimer,
          stop: stopTimer,
        }}
      >
        <Story />
      </TimerContext>
    ),
  ],
});

export const Idle = meta.story({});
