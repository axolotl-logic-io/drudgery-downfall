import { HealthMeter } from "@/shared/presentation/ui/health-meter.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Health",
  component: HealthMeter,
  tags: ["autodocs"],
  args: { "aria-label": "Health", min: 0, max: 100, value: 72 },
});

export const Meter = meta.story({});

export const LowMeter = meta.story({
  args: { value: 8 },
});

export const TarotMeter = meta.story({
  args: { variant: "tarot" },
});
