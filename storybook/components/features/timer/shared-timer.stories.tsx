import preview from "#.storybook/preview.tsx";
import { stopClock, TIMER_ACCOUNT, WORKING } from "#storybook/shared/timer.ts";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";

// Another account's timer, as a stream link shows it. It polls that
// account's timer for changes.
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
