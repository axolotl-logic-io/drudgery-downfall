import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";
import preview from "../../../../.storybook/preview.tsx";

const ACCOUNT_ID = USER_ID.parse("00000000-0000-4000-8000-000000000811");
const GRIMOIRE = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000812");
const MINUTE_MS = 60_000;
const ELAPSED_MINUTES = 8;
const ACTIVE_SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.now() - ELAPSED_MINUTES * MINUTE_MS,
};
const startTimer = fn((schedule: TimerSchedule) => Promise.resolve(schedule));

const meta = preview.meta({
  component: PanelTimer,
  parameters: {
    layout: "centered",
  },
  args: {
    questId: GRIMOIRE,
  },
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
        <div className="w-80 rounded-box border border-line bg-field p-4 side-panel-sidebar">
          <Story />
        </div>
      </TimerContext>
    ),
  ],
});

export const Idle = meta.story({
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
        <div className="w-80 rounded-box border border-line bg-field p-4 side-panel-sidebar">
          <Story />
        </div>
      </TimerContext>
    ),
  ],
});
