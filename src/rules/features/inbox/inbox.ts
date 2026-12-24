// What the Inbox shows: the user's tasks that aren't checked off, or for a
// recurring one, not in its current period, less the ones the user snoozed
// today. A snooze hides the task there and leaves its streak alone. The browser
// imports this module, so it imports nothing from the server.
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

// The unfinished tasks, snoozed ones included: daily, then weekly, then
// monthly, then the ones that don't repeat, each in the grimoires' order.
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

// The tasks that aren't snoozed, which the Inbox lists.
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
