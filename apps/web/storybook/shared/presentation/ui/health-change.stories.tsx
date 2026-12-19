import { HealthChange } from "@/shared/presentation/ui/health-change.tsx";
import preview from "../../../../.storybook/preview.tsx";

// A change to health or experience, toned by its kind.
const meta = preview.meta({
  title: "Shared UI/Health Change",
  component: HealthChange,
  tags: ["autodocs"],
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
