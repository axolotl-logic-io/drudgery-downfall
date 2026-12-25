import preview from "#.storybook/preview.tsx";
import {
  TASK_PASSAGE_TASKS,
  TASKS,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import { GrimoireCardTasks } from "@/components/features/passages/grimoire-card-tasks.tsx";

// A passage's tasks on its grimoire's card on the Grimoires page.
const meta = preview.meta({
  component: GrimoireCardTasks,
  args: {
    grimoireId: THESIS_ID,
    passage: TASKS,
    contents: TASK_PASSAGE_TASKS,
    label: "Tasks in Thesis",
    heading: true,
    footer: <span>3 days ago</span>,
  },
});

export const OnGrimoiresPage = meta.story({});

export const WithoutHeading = meta.story({ args: { heading: false } });
