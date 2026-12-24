import preview from "#.storybook/preview.tsx";
import { HealthMeter } from "@/components/features/health/health-meter.tsx";

const meta = preview.meta({
  component: HealthMeter,
  args: { "aria-label": "Health", min: 0, max: 100, value: 72 },
});

export const Meter = meta.story({});

export const LowMeter = meta.story({
  args: { value: 8 },
});
