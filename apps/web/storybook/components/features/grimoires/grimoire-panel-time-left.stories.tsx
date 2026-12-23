import type { ComponentType, ContextType, JSX } from "react";
import { fn } from "storybook/test";
import { GrimoirePanelTimeLeft } from "@/components/features/grimoires/grimoire-panel-time-left.tsx";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";
import preview from "../../../../.storybook/preview.tsx";

const MINUTE_MS = 60_000;
const WORK_ELAPSED_MINUTES = 10;
const BREAK_ELAPSED_MINUTES = 27;
const ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000911");
const startTimer = fn((schedule: TimerSchedule) => Promise.resolve(schedule));

// The schedules start relative to when the story loads, so the button counts
// down from a fixed point in each phase.
const LOADED_MS = Date.now();
const WORKING: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: LOADED_MS - WORK_ELAPSED_MINUTES * MINUTE_MS,
};
const ON_BREAK: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: LOADED_MS - BREAK_ELAPSED_MINUTES * MINUTE_MS,
};

function withSchedule(
  schedule: TimerSchedule | undefined,
): (Story: ComponentType) => JSX.Element {
  // Each decorator builds its context value once, so every render reuses it.
  const timer: ContextType<typeof TimerContext> = {
    account: ACCOUNT,
    schedule,
    history: [],
    start: startTimer,
  };
  return (Story: ComponentType): JSX.Element => (
    <TimerContext value={timer}>
      <div className="flex">
        <Story />
      </div>
    </TimerContext>
  );
}

// The time left in the grimoire's running timer, shown in the grimoire
// panel's header as a link to the Timer tab.
const meta = preview.meta({
  component: GrimoirePanelTimeLeft,
  tags: ["autodocs"],
});

export const Working = meta.story({ decorators: [withSchedule(WORKING)] });

export const OnBreak = meta.story({ decorators: [withSchedule(ON_BREAK)] });

export const NoTimer = meta.story({ decorators: [withSchedule(undefined)] });
