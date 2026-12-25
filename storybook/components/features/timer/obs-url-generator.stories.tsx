import preview from "#.storybook/preview.tsx";
import { TIMER_ACCOUNT, WORKING } from "#storybook/shared/timer.ts";
import { ObsUrlGenerator } from "@/components/features/timer/obs-url-generator.tsx";

const meta = preview.meta({
  component: ObsUrlGenerator,
  parameters: {
    layout: "centered",
  },
  args: {
    account: TIMER_ACCOUNT,
  },
});

export const WithActiveTimer = meta.story({
  args: {
    schedule: WORKING,
  },
});

export const WithoutSchedule = meta.story({
  args: {
    schedule: undefined,
  },
});
