// What the Inbox shows: the user's recurring tasks that aren't checked off in
// their current period, less the ones the user snoozed today. A snooze hides
// the task there and leaves its streak alone. The browser imports this module,
// so it imports nothing from the server.
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import type {
  InboxChange,
  InboxTask,
  InboxTaskAddress,
} from "@/domain/features/inbox/inbox-task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";

function isAt(
  { grimoire, number }: InboxTask,
  address: InboxTaskAddress,
): boolean {
  return grimoire.id === address.grimoireId && number === address.number;
}

// The unfinished tasks, snoozed ones included: daily, then weekly, then
// monthly, each in the grimoires' order.
function inboxTasks(
  grimoires: readonly StreakGrimoire[],
  snoozes: readonly InboxTaskAddress[],
): readonly InboxTask[] {
  const unfinished = grimoires.flatMap(({ grimoire, history, tasks }) =>
    tasks
      .filter(({ done }) => !done)
      .map(({ number, text, cadence }) => ({
        number,
        text,
        cadence,
        grimoire,
        today: history.today,
        snoozed: snoozes.some(
          (each) => each.grimoireId === grimoire.id && each.number === number,
        ),
      })),
  );
  return CADENCES.flatMap((cadence) =>
    unfinished.filter((task) => task.cadence === cadence),
  );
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
