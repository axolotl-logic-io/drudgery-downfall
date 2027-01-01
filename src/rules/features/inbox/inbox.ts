import type {
  HomeGoal,
  HomeItems,
  HomePart,
  HomeTask,
  ItemId,
  ItemRecord,
} from "@/domain/features/home/home-items.ts";
import type {
  InboxChange,
  InboxItem,
  InboxPart,
  InboxTask,
  UsualPlace,
} from "@/domain/features/inbox/inbox-item.ts";
import { habitOf, shownTask } from "@/rules/features/home/home-items.ts";
import {
  isHabitDue,
  isPossibleDay,
  isTaskDue,
  withTime,
} from "@/rules/features/schedules/schedule.ts";
import { latestDate } from "@/rules/features/streaks/streaks.ts";

// Below the lowest place, so these habits come last, in the order they had.
const NO_USUAL_PLACE = -1;

const KIND_ORDER = ["habit", "task", "essay", "zotero-collection", "tally"] as const;

function hasActivityToday(record: ItemRecord | undefined): boolean {
  return record?.ages[0] === 0;
}

function dueTask(
  row: HomeTask,
  goal: HomeGoal,
  record: ItemRecord | undefined,
): Omit<InboxTask, "goal" | "today" | "snoozed"> | undefined {
  const { id, passage } = row;
  if (row.recurring) {
    const { habit: task } = habitOf(row, goal, record);
    return isHabitDue(task, goal.today) ? { kind: "habit", id, passage, task } : undefined;
  }
  const task = shownTask(row, [], goal.today);
  if (passage.type === "tally") {
    const isDue = isPossibleDay(row.days, goal.today) && !hasActivityToday(record);
    return isDue ? { kind: "tally", id, passage, task } : undefined;
  }
  const since = latestDate([row.createdAt, row.scheduledSince], goal.timeZone);
  const isDue = !row.checkedOff && isTaskDue(row.days, since, goal.today);
  return isDue ? { kind: "task", id, passage, task } : undefined;
}

function duePart(
  { id, name, type, days }: HomePart,
  { today }: HomeGoal,
  record: ItemRecord | undefined,
): Omit<InboxPart, "goal" | "today" | "snoozed"> | undefined {
  if (!isPossibleDay(days, today) || hasActivityToday(record)) {
    return undefined;
  }
  return { kind: type, id, passage: { id, name, type } };
}

/** Everything that is for today and isn't done, with the habits in someone's usual order. */
function inboxItems({
  goals,
  tasks,
  parts,
  records,
  snoozes,
  usualPlaces,
}: HomeItems & {
  readonly snoozes: readonly { readonly id: ItemId }[];
  readonly usualPlaces: readonly UsualPlace[];
}): readonly InboxItem[] {
  const recordOf = new Map(records.map((record) => [record.id, record]));
  const snoozed = new Set(snoozes.map(({ id }) => id));
  const earliness = new Map<ItemId, number>(
    usualPlaces.map((place) => [place.id, place.earliness]),
  );
  const items = goals.flatMap((goal): readonly InboxItem[] => {
    const place = { goal: { id: goal.id, name: goal.name }, today: goal.today };
    return [
      ...tasks
        .filter(({ goalId }) => goalId === goal.id)
        .flatMap((row) => dueTask(row, goal, recordOf.get(row.id)) ?? []),
      ...parts
        .filter(({ goalId }) => goalId === goal.id)
        .flatMap((part) => duePart(part, goal, recordOf.get(part.id)) ?? []),
    ].map((item) => ({ ...item, ...place, snoozed: snoozed.has(item.id) }));
  });
  return items.toSorted(
    (one, other) =>
      KIND_ORDER.indexOf(one.kind) - KIND_ORDER.indexOf(other.kind) ||
      (earliness.get(other.id) ?? NO_USUAL_PLACE) - (earliness.get(one.id) ?? NO_USUAL_PLACE),
  );
}

function awakeItems(items: readonly InboxItem[]): readonly InboxItem[] {
  return items.filter(({ snoozed }) => !snoozed);
}

/** The item after someone did it, or nothing once it has left the Inbox. */
function afterDone(item: InboxItem): readonly InboxItem[] {
  if (item.kind !== "habit") {
    return [];
  }
  const task = withTime(item.task, { isAdded: true, isToday: true });
  return isHabitDue(task, item.today) ? [{ ...item, task }] : [];
}

function withInboxChange(items: readonly InboxItem[], change: InboxChange): readonly InboxItem[] {
  if (change.kind === "unsnooze-all") {
    return items.map((item) => ({ ...item, snoozed: false }));
  }
  return items.flatMap((item) => {
    if (item.id !== change.id) {
      return [item];
    }
    return change.kind === "done" ? afterDone(item) : [{ ...item, snoozed: change.snoozed }];
  });
}

export { awakeItems, inboxItems, withInboxChange };
