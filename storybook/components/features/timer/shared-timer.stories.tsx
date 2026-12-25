import preview from "#.storybook/preview.tsx";
import { stopClock, TIMER_ACCOUNT, WORKING } from "#storybook/shared/timer.ts";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";

const meta = preview.meta({
  component: SharedTimer,
  beforeEach: stopClock,
  args: {
    account: TIMER_ACCOUNT,
    initial: { revision: 1, schedule: WORKING },
  },
});

export const Running = meta.story({});

export const Waiting = meta.story({
  args: { initial: { revision: 0, schedule: null } },
});

export const Focused = meta.story({ args: { focus: true } });
