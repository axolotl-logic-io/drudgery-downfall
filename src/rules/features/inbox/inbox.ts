import type {
  InboxChange,
  InboxTask,
  InboxTaskAddress,
  OneOffTask,
} from "@/domain/features/inbox/inbox-task.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import { inTaskOrder } from "@/rules/features/priorities/task-order.ts";

function isAt(
  { grimoire, taskNumber }: Pick<InboxTask, "grimoire" | "taskNumber">,
  address: InboxTaskAddress,
): boolean {
  return grimoire.id === address.grimoireId && taskNumber === address.number;
}

function inboxTasks({
  streaks,
  oneOffs,
  snoozes,
  order,
}: {
  readonly streaks: readonly StreakGrimoire[];
  readonly oneOffs: readonly OneOffTask[];
  readonly snoozes: readonly InboxTaskAddress[];
  readonly order: readonly TaskId[];
}): readonly InboxTask[] {
  const recurring = streaks.flatMap(({ grimoire, history, tasks }) =>
    tasks
      .filter(({ done }) => !done)
      .map(({ id, number, text, cadence, createdAt, passage }) => ({
        kind: "recurring" as const,
        id,
        taskNumber: number,
        text,
        checkedOff: false,
        recurring: true,
        cadence,
        createdAt,
        passage,
        grimoire,
        today: history.today,
      })),
  );
  return inTaskOrder(
    [
      ...recurring,
      ...oneOffs.map((task) => ({ kind: "one-off" as const, ...task })),
    ],
    order,
  ).map((task) => ({
    ...task,
    snoozed: snoozes.some((address) => isAt(task, address)),
  }));
}

function awakeTasks(tasks: readonly InboxTask[]): readonly InboxTask[] {
  return tasks.filter(({ snoozed }) => !snoozed);
}

function withInboxChange(
  tasks: readonly InboxTask[],
  change: InboxChange,
): readonly InboxTask[] {
  if (change.kind === "check-off") {
    return tasks.filter((task) => !isAt(task, change));
  }
  if (change.kind === "snooze") {
    return tasks.map((task) =>
      isAt(task, change) ? { ...task, snoozed: change.snoozed } : task,
    );
  }
  return tasks.map((task) => ({ ...task, snoozed: false }));
}

export { awakeTasks, inboxTasks, withInboxChange };
