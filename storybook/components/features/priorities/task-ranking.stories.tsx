import preview from "#.storybook/preview.tsx";
import { RANKED_TASKS } from "#storybook/shared/ranking.ts";
import { TaskRanking } from "@/client/features/priorities/task-ranking.tsx";

const meta = preview.meta({
  component: TaskRanking,
  parameters: {
    layout: "padded",
  },
  args: { tasks: RANKED_TASKS },
});

export const Default = meta.story({});

export const Phone = meta.story({
  globals: { viewport: { value: "phone", isRotated: false } },
});

export const Empty = meta.story({ args: { tasks: [] } });
