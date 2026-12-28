import type {
  InboxChange,
  InboxTask,
  InboxTaskAddress,
  OneOffTask,
  UsualPlace,
} from "@/domain/features/inbox/inbox-task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";

// Below the lowest place, so these tasks come last, in the order they had.
const NO_USUAL_PLACE = -1;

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
  usualPlaces,
}: {
  readonly streaks: readonly StreakGrimoire[];
  readonly oneOffs: readonly OneOffTask[];
  readonly snoozes: readonly InboxTaskAddress[];
  readonly usualPlaces: readonly UsualPlace[];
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
  const earliness = new Map(
    usualPlaces.map((place) => [place.id, place.earliness]),
  );
  const byCadence = CADENCES.flatMap((cadence) =>
    recurring.filter((task) => task.cadence === cadence),
  );
  return [
    ...byCadence.toSorted(
      (one, other) =>
        (earliness.get(other.id) ?? NO_USUAL_PLACE) -
        (earliness.get(one.id) ?? NO_USUAL_PLACE),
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
