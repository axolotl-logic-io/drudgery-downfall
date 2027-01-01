import preview from "#.storybook/preview.tsx";
import { AimCount } from "@/web/features/schedules/aim-count.tsx";

const meta = preview.meta({
  component: AimCount,
  args: { habit: { aimTimes: 3, cadence: "weekly", timesInPeriod: 2 } },
});

export const BelowAim = meta.story({});

export const PastAim = meta.story({
  args: { habit: { aimTimes: 3, cadence: "weekly", timesInPeriod: 5 } },
});

export const Stacked = meta.story({ args: { layout: "stack" } });

export const TooManyForCircles = meta.story({
  args: { habit: { aimTimes: 12, cadence: "monthly", timesInPeriod: 4 } },
});
