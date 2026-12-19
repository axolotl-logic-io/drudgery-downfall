import { CurrentTimerProvider } from "@/client/features/timer/current-timer-provider.tsx";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import { SharedTimer } from "@/client/features/timer/shared-timer.tsx";
import type { CurrentTimer } from "@/shared/contracts/timer.ts";
import { USER_ID } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import preview from "../../../.storybook/preview.tsx";

const MINUTE_MS = 60_000;
const ELAPSED_MINUTES = 8;
const ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000931");

// The schedule starts relative to when the story loads, so the timer runs.
const STARTED_MS: number = Date.now() - ELAPSED_MINUTES * MINUTE_MS;
const SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: STARTED_MS,
};
const CURRENT: CurrentTimer = {
  revision: 1,
  history: [{ schedule: SCHEDULE, fromMs: STARTED_MS }],
};

// Another account's timer, as a stream link shows it. It polls that
// account's timer for changes.
const meta = preview.meta({
  title: "Features/Timer/Shared Timer",
  component: SharedTimer,
  tags: ["autodocs"],
  args: { account: ACCOUNT, initial: SCHEDULE, theme: undefined },
});

export const Running = meta.story({});

export const Waiting = meta.story({ args: { initial: null } });

export const Focused = meta.story({ args: { focus: true } });

export const AccountTimer = meta.story({
  render: () => (
    <CurrentTimerProvider account={ACCOUNT} initial={CURRENT}>
      <PanelTimer />
    </CurrentTimerProvider>
  ),
});
