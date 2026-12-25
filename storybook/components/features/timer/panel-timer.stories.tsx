import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import {
  SHARED_TIMER_SCHEDULE,
  startTimer,
  stopTimer,
} from "#storybook/shared/timer.ts";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";

const ACCOUNT_ID = USER_ID.parse("00000000-0000-4000-8000-000000000811");
const GRIMOIRE = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000812");

const meta = preview.meta({
  component: PanelTimer,
  parameters: {
    layout: "centered",
  },
  args: {
    grimoireId: GRIMOIRE,
  },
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
          stop: stopTimer,
        }}
      >
        <div className="w-80 rounded-box border border-line bg-field p-4 side-panel-sidebar">
          <Story />
        </div>
      </TimerContext>
    ),
  ],
});
