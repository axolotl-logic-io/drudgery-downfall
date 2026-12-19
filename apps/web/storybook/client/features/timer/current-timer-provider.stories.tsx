import { CurrentTimerProvider } from "@/client/features/timer/current-timer-provider.tsx";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import type { CurrentTimer } from "@/shared/contracts/timer.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  SHARED_TIMER_ACCOUNT,
  SHARED_TIMER_SCHEDULE,
} from "../../../fixtures/timer.ts";

const CURRENT: CurrentTimer = {
  revision: 1,
  history: [
    { schedule: SHARED_TIMER_SCHEDULE, fromMs: SHARED_TIMER_SCHEDULE.startMs },
  ],
};

// The provider that gives the current account's timer to the timer panel below it.
const meta = preview.meta({
  title: "Features/Timer/Current Timer Provider",
  component: CurrentTimerProvider,
  tags: ["autodocs"],
});

export const AccountTimer = meta.story({
  render: () => (
    <CurrentTimerProvider account={SHARED_TIMER_ACCOUNT} initial={CURRENT}>
      <PanelTimer />
    </CurrentTimerProvider>
  ),
});
