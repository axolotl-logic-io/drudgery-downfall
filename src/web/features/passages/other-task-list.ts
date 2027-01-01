import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

type TaskKind = Extract<Passage["type"], "habit" | "task">;

/** One-off tasks become repeatable, and the reverse. A tally has no other kind. */
function otherTaskKind(kind: Passage["type"]): TaskKind | undefined {
  if (kind === "habit") {
    return "task";
  }
  return kind === "task" ? "habit" : undefined;
}

/** The goal's list for tasks of the other kind. */
function otherTaskList(
  goals: readonly MoveGoal[],
  goalId: GoalId,
  { type }: Passage,
): Passage | undefined {
  const other = otherTaskKind(type);
  return goals
    .find(({ id }) => id === goalId)
    ?.passages.find((passage) => other !== undefined && passage.type === other);
}

export { otherTaskKind, otherTaskList };
