import preview from "#.storybook/preview.tsx";
import { CONSISTENCY } from "#storybook/shared/home.ts";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";

const meta = preview.meta({
  component: ConsistencyMonitor,
  parameters: {
    layout: "padded",
  },
  args: {
    goals: CONSISTENCY,
  },
});

export const EveryKind = meta.story({});

export const Phone = meta.story({
  globals: { viewport: { value: "phone", isRotated: false } },
});

export const Empty = meta.story({ args: { goals: [] } });
