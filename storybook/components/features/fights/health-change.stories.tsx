import preview from "#.storybook/preview.tsx";
import { HealthChange } from "@/components/features/fights/health-change.tsx";

// A change to health or experience, toned by its kind.
const meta = preview.meta({
  component: HealthChange,
});

export const Changes = meta.story({
  render: () => (
    <ul className="flex flex-col gap-1">
      <HealthChange kind="damage">−12 health</HealthChange>
      <HealthChange kind="experience">+40 experience</HealthChange>
    </ul>
  ),
});
