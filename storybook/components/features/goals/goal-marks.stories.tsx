import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/goal-entries.ts";
import { GoalMarks } from "@/web/features/goals/goal-marks.tsx";

const meta = preview.meta({
  component: GoalMarks,
});

export const Marks = meta.story({
  render: () => (
    <ul className="flex flex-col gap-2">
      {ENTRIES.map(({ goal, resting }) => (
        <li className="flex items-center gap-2" key={goal.id}>
          <GoalMarks goal={goal} resting={resting} />
          {goal.name}
        </li>
      ))}
    </ul>
  ),
});
