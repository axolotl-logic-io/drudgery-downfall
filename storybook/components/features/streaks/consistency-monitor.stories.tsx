import preview from "#.storybook/preview.tsx";
import { CONSISTENCY } from "#storybook/shared/consistency.ts";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";

const meta = preview.meta({
  component: ConsistencyMonitor,
  parameters: {
    layout: "padded",
  },
  args: {
    tasks: CONSISTENCY,
  },
});

export const AllCadences = meta.story({});

export const Phone = meta.story({
  globals: { viewport: { value: "phone", isRotated: false } },
});

export const Empty = meta.story({ args: { tasks: [] } });
