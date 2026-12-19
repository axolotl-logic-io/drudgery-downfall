import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { TimerContext } from "@/client/features/timer/account-timer-context.ts";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import { GRIMOIRE_ID, USER_ID } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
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
  title: "Features/Timer/Panel Timer",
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
        <div className="side-panel-sidebar w-80 rounded-box border border-line bg-field p-4">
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
        <div className="side-panel-sidebar w-80 rounded-box border border-line bg-field p-4">
          <Story />
        </div>
      </TimerContext>
    ),
  ],
});
