import type { JSX } from "react";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { GoalContents } from "@/web/features/goals/goal-contents.tsx";

/** What a goal's page shows when the goal has one collection, which isn't of habits. */
function shownCollection({
  goalId,
  passage,
  contents,
  moveGoals = [],
  tallies,
}: {
  readonly goalId: GoalId;
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly moveGoals?: readonly MoveGoal[];
  readonly tallies?: TallyGoal;
}): JSX.Element {
  return (
    <GoalContents
      goalId={goalId}
      passages={[{ passage, href: goalPath(goalId), content: { kind: "list", contents } }]}
      habits={{ goal: { id: goalId, name: "Travel" }, today: "2026-11-24", habits: [] }}
      moveGoals={moveGoals}
      tallies={tallies}
      newPassageZotero={undefined}
    />
  );
}

export { shownCollection };
