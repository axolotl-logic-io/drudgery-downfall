import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import type {
  InboxChange,
  InboxTask,
  InboxTaskAddress,
  OneOffTask,
} from "@/domain/features/inbox/inbox-task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";

function isAt(
  { grimoire, number }: Pick<InboxTask, "grimoire" | "number">,
  address: InboxTaskAddress,
): boolean {
  return grimoire.id === address.grimoireId && number === address.number;
}

function inboxTasks({
  streaks,
  oneOffs,
  snoozes,
}: {
  readonly streaks: readonly StreakGrimoire[];
  readonly oneOffs: readonly OneOffTask[];
  readonly snoozes: readonly InboxTaskAddress[];
}): readonly InboxTask[] {
  const recurring = streaks.flatMap(({ grimoire, history, tasks }) =>
    tasks
      .filter(({ done }) => !done)
      .map(({ number, text, cadence }) => ({
        kind: "recurring" as const,
        number,
        text,
        cadence,
        grimoire,
        today: history.today,
      })),
  );
  return [
    ...CADENCES.flatMap((cadence) =>
      recurring.filter((task) => task.cadence === cadence),
    ),
    ...oneOffs.map((task) => ({ kind: "one-off" as const, ...task })),
  ].map((task) => ({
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
