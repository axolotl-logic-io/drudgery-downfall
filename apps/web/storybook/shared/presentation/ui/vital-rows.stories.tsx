import { HealthMeter } from "@/shared/presentation/ui/health-meter.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { ProgressBar } from "@/shared/presentation/ui/progress-bar.tsx";
import {
  VitalLabel,
  VitalRows,
  VitalValue,
} from "@/shared/presentation/ui/vital-rows.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Vital Rows",
  component: VitalRows,
  tags: ["autodocs"],
});

export const Default = meta.story({
  render: () => (
    <VitalRows>
      <VitalLabel>
        <Icon name="heart" />
        Health
      </VitalLabel>
      <HealthMeter aria-label="Health" max={100} min={0} value={72} />
      <VitalValue>72 / 100</VitalValue>
      <VitalLabel>
        <Icon name="sparkle" />
        Experience
      </VitalLabel>
      <ProgressBar
        aria-label="Experience"
        max={500}
        tone="experience"
        value={320}
      />
      <VitalValue>320 / 500</VitalValue>
    </VitalRows>
  ),
});

export const Compact = meta.story({
  render: () => (
    <VitalRows compact={true}>
      <VitalLabel compact={true}>
        <Icon name="heart" />
        Health
      </VitalLabel>
      <HealthMeter aria-label="Health" max={100} min={0} value={40} />
      <VitalValue>40 / 100</VitalValue>
    </VitalRows>
  ),
});
