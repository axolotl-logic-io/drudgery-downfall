import preview from "#.storybook/preview.tsx";
import { Medallion } from "@/components/base/medallion.tsx";
import { TimerHourglass } from "@/components/features/timer/timer-hourglass.tsx";

const meta = preview.meta({
  component: Medallion,
  args: {
    children: <TimerHourglass elapsedFraction={0} variant="medallion" />,
  },
});

export const WithHourglass = meta.story({});
