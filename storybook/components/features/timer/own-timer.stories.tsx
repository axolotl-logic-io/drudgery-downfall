import preview from "#.storybook/preview.tsx";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { OwnTimer } from "@/components/features/timer/own-timer.tsx";

const meta = preview.meta({
  component: OwnTimer,
  beforeEach: stopClock,
});

export const Running = meta.story({ decorators: [withTimer(WORKING)] });

export const Idle = meta.story({});
