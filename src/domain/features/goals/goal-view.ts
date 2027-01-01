import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";

interface GoalView {
  /** The part of the goal that the page shows. Collections and items share one address form. */
  readonly section: "overview" | "members" | PassageId | TaskId;
  readonly citing: boolean;
}

export type { GoalView };
