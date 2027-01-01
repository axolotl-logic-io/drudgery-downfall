import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";

const POSTPONE = {
  next: "postponed",
  label: "goalStatus.postpone",
  saved: "goalStatus.postponed",
} as const;
const COMPLETE = {
  next: "completed",
  label: "goalStatus.complete",
  saved: "goalStatus.completed",
} as const;
const DELETE = {
  next: "deleted",
  label: "goalStatus.delete",
  saved: "goalStatus.deleted",
} as const;

/** What a goal's settings offer, besides the way back to being active. */
const STATUS_CHANGES = {
  active: [POSTPONE, COMPLETE, DELETE],
  postponed: [COMPLETE, DELETE],
  completed: [DELETE],
  deleted: [],
} as const;

const REACTIVATE = {
  postponed: { next: "active", label: "goalStatus.resume", saved: "goalStatus.resumed" },
  completed: { next: "active", label: "goalStatus.reopen", saved: "goalStatus.reopened" },
  deleted: { next: "active", label: "goalStatus.restore", saved: "goalStatus.restored" },
} as const;

type StatusChange = (typeof STATUS_CHANGES)[GoalStatus][number];

/** What the form's chosen status does, if the person chose one. */
function chosenChange(status: GoalStatus, form: FormData): StatusChange | undefined {
  const changes: readonly StatusChange[] = STATUS_CHANGES[status];
  return changes.find(({ next }) => next === form.get("status"));
}

export { chosenChange, REACTIVATE, STATUS_CHANGES, type StatusChange };
