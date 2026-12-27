import preview from "#.storybook/preview.tsx";
import { STREAK_PASSAGES } from "#storybook/shared/passages.ts";
import { STREAK_GRIMOIRES } from "#storybook/shared/streaks.ts";
import { RecurringTasks } from "@/client/features/streaks/recurring-tasks.tsx";

const meta = preview.meta({
  component: RecurringTasks,
  parameters: {
    layout: "padded",
  },
  args: {
    grimoires: STREAK_GRIMOIRES,
    order: [],
    taskPassages: STREAK_PASSAGES,
  },
});

export const AllCadences = meta.story({});

export const Phone = meta.story({
  globals: { viewport: { value: "phone", isRotated: false } },
});

export const OnlyDaily = meta.story({
  args: {
    grimoires: STREAK_GRIMOIRES.map((entry) => ({
      ...entry,
      tasks: entry.tasks.filter(({ cadence }) => cadence === "daily"),
    })),
  },
});

export const Empty = meta.story({ args: { grimoires: [] } });

export const EmptyWithoutPassages = meta.story({
  args: { grimoires: [], taskPassages: { choices: [], defaultId: undefined } },
});
