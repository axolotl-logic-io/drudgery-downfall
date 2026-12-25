import preview from "#.storybook/preview.tsx";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";

// The page of a timer link that names no timer. The link's query chooses whether the page shows
// the timer only.
const meta = preview.meta({
  component: TimerLinkPage,
  args: { query: {}, children: <p>25:00</p> },
  beforeEach: stopClock,
  decorators: [withTimer(WORKING)],
});

export const Setup = meta.story({});

export const TimerOnly = meta.story({
  args: { query: { mode: "focus" } },
});
