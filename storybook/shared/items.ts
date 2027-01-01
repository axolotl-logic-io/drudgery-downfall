import { LIFE, THESIS, TODAY } from "#storybook/shared/passages.ts";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalPageSection } from "@/web/features/goals/goal-page.tsx";

function itemSection(
  passage: Passage,
  item: Task,
  history: Partial<ItemHistory> = {},
): GoalPageSection {
  return {
    kind: "item",
    passage,
    item,
    history: { since: "2026-11-02", checkOffs: [], ...history },
    today: TODAY,
    moveGoals: [THESIS, LIFE],
  };
}

export { itemSection };
