import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/goal-entries.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { FinderLink, FinderRow } from "@/web/features/goals/finder-results.tsx";
import { GoalMarks } from "@/web/features/goals/goal-marks.tsx";
import { GoalSeal } from "@/web/features/goals/goal-seal.tsx";

const meta = preview.meta({
  component: FinderRow,
});

export const Rows = meta.story({
  render: () => (
    <ul>
      {ENTRIES.map(({ goal, resting }) => (
        <FinderRow key={goal.id}>
          <GoalSeal goal={goal} />
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <FinderLink href={goalPath(goal.id)}>{goal.name}</FinderLink>
            <GoalMarks goal={goal} resting={resting} />
          </div>
        </FinderRow>
      ))}
    </ul>
  ),
});
