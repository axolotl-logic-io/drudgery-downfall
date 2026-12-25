import preview from "#.storybook/preview.tsx";
import { stopClock, TIMER_ACCOUNT, WORKING } from "#storybook/shared/timer.ts";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";

const meta = preview.meta({
  component: SharedTimer,
  beforeEach: stopClock,
  args: {
    account: TIMER_ACCOUNT,
    initial: WORKING,
  },
});

export const Running = meta.story({});

export const Waiting = meta.story({ args: { initial: null } });

export const Focused = meta.story({ args: { focus: true } });
