import preview from "#.storybook/preview.tsx";
import { stopClock, TIMER_ACCOUNT, WORKING } from "#storybook/shared/timer.ts";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";

const CURRENT: CurrentTimer = {
  revision: 1,
  history: [{ schedule: WORKING, fromMs: WORKING.startMs }],
};

// The provider that gives the current account's timer to the timer panel below it.
const meta = preview.meta({
  component: CurrentTimerProvider,
  beforeEach: stopClock,
});

export const AccountTimer = meta.story({
  render: () => (
    <CurrentTimerProvider account={TIMER_ACCOUNT} initial={CURRENT}>
      <PanelTimer />
    </CurrentTimerProvider>
  ),
});
