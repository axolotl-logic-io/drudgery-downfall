import preview from "#.storybook/preview.tsx";
import { InvalidTimer } from "@/components/features/timer/timer-display.tsx";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";

// The page of a timer link that names no timer. The link's query chooses whether the page shows
// the timer only.
const meta = preview.meta({
  component: TimerLinkPage,
  args: { query: { mode: "focus" }, children: <InvalidTimer /> },
});

export const TimerOnly = meta.story({});
