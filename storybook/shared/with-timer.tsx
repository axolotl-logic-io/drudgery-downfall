import type { ComponentType, ContextType, JSX } from "react";
import { fn } from "storybook/test";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";
import { TIMER_ACCOUNT } from "./timer.ts";

// A decorator that gives a story the account's timer, running or not started.
function withTimer(
  schedule?: TimerSchedule,
): (Story: ComponentType) => JSX.Element {
  const timer: ContextType<typeof TimerContext> = {
    account: TIMER_ACCOUNT,
    schedule,
    history:
      schedule === undefined ? [] : [{ schedule, fromMs: schedule.startMs }],
    start: fn(() => Promise.resolve()),
    stop: fn(() => Promise.resolve()),
  };
  return (Story: ComponentType): JSX.Element => (
    <TimerContext value={timer}>
      <Story />
    </TimerContext>
  );
}

export { withTimer };
