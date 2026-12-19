import { HealthChange } from "@/shared/presentation/ui/health-change.tsx";
import { HealthMeter } from "@/shared/presentation/ui/health-meter.tsx";
import preview from "../../.storybook/preview.tsx";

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

export const Changes = meta.story({
  render: () => (
    <ul className="flex flex-col gap-1">
      <HealthChange as="li" kind="damage">
        −12 health
      </HealthChange>
      <HealthChange as="li" kind="at-stake">
        8 health at stake
      </HealthChange>
      <HealthChange as="li" kind="healing">
        +5 health
      </HealthChange>
      <HealthChange as="li" kind="experience">
        +40 experience
      </HealthChange>
      <HealthChange as="li" kind="none">
        No change
      </HealthChange>
    </ul>
  ),
});
