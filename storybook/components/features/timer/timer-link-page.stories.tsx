import preview from "#.storybook/preview.tsx";
import { InvalidTimer } from "@/components/features/timer/timer-display.tsx";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";

const meta = preview.meta({
  component: TimerLinkPage,
  args: { query: { mode: "focus" }, children: <InvalidTimer /> },
});

export const TimerOnly = meta.story({});
