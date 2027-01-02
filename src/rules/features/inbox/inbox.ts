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
  InboxHabit,
  InboxItem,
  InboxPart,
  InboxTask,
  UsualPlace,
} from "@/domain/features/inbox/inbox-item.ts";
import { habitOf, shownTask } from "@/rules/features/home/home-items.ts";
import { isHabitDue, isPossibleDay } from "@/rules/features/schedules/schedule.ts";
import { withMark } from "@/rules/features/streaks/streaks.ts";

// Below the lowest place, so these habits come last, in the order they had.
const NO_USUAL_PLACE = -1;

const KIND_ORDER = ["habit", "task", "essay"] as const;

interface GoalItems extends Pick<InboxItem, "goal" | "today"> {
  readonly items: readonly InboxItem[];
}

interface InboxSource extends HomeItems {
  readonly snoozes: readonly { readonly id: ItemId }[];
  readonly usualPlaces: readonly UsualPlace[];
}

type Unplaced<Item extends InboxItem> = Omit<Item, "goal" | "today" | "snoozed">;

function hasActivityToday(record: ItemRecord | undefined): boolean {
  return record?.ages[0] === 0;
}

function listedTask(
  row: HomeTask,
  goal: HomeGoal,
  record: ItemRecord | undefined,
): Unplaced<InboxHabit> | Unplaced<InboxTask> | undefined {
  const { id, passage } = row;
  if (row.recurring) {
    return { kind: "habit", id, passage, ...habitOf(row, goal, record) };
  }
  const isDue = isPossibleDay(row.days, goal.today) && !row.checkedOff;
  return isDue ? { kind: "task", id, passage, task: shownTask(row, [], goal.today) } : undefined;
}

function duePart(
  { id, name, type, days }: HomePart,
  { today }: HomeGoal,
  record: ItemRecord | undefined,
): Unplaced<InboxPart> | undefined {
  if (!isPossibleDay(days, today) || hasActivityToday(record)) {
    return undefined;
  }
  return { kind: type, id, passage: { id, name, type } };
}

/** Whether an item still needs doing today. Only a habit stays when it doesn't. */
function isDue(item: InboxItem): boolean {
  return item.kind !== "habit" || isHabitDue(item.habit, item.today);
}

/**
 * Every habit, and the other items that are for today and aren't done. Each goal
 * has its items together: the habits, where the ones that are due come first, then
 * the tasks and the essays. Everything else is in someone's usual order.
 */
function habitsAndDueItems({
  goals,
  tasks,
  parts,
  records,
  snoozes,
  usualPlaces,
}: InboxSource): readonly InboxItem[] {
  const recordOf = new Map(records.map((record) => [record.id, record]));
  const snoozed = new Set(snoozes.map(({ id }) => id));
  const earliness = new Map<ItemId, number>(
    usualPlaces.map((place) => [place.id, place.earliness]),
  );
  function inUsualOrder(one: InboxItem, other: InboxItem): number {
    return (
      KIND_ORDER.indexOf(one.kind) - KIND_ORDER.indexOf(other.kind) ||
      Number(isDue(other)) - Number(isDue(one)) ||
      (earliness.get(other.id) ?? NO_USUAL_PLACE) - (earliness.get(one.id) ?? NO_USUAL_PLACE)
    );
  }
  return goals.flatMap((goal): readonly InboxItem[] => {
    const place = { goal: { id: goal.id, name: goal.name }, today: goal.today };
    return [
      ...tasks
        .filter(({ goalId }) => goalId === goal.id)
        .flatMap((row) => listedTask(row, goal, recordOf.get(row.id)) ?? []),
      ...parts
        .filter(({ goalId }) => goalId === goal.id)
        .flatMap((part) => duePart(part, goal, recordOf.get(part.id)) ?? []),
    ]
      .map((item): InboxItem => ({ ...item, ...place, snoozed: snoozed.has(item.id) }))
      .toSorted(inUsualOrder);
  });
}

/** The items that are for today. A habit stays after it's done, and the others leave. */
function inboxItems(source: InboxSource): readonly InboxItem[] {
  return habitsAndDueItems(source).filter(
    (item) => item.kind !== "habit" || isPossibleDay(item.habit.days, item.today),
  );
}

function awakeItems(items: readonly InboxItem[]): readonly InboxItem[] {
  return items.filter(({ snoozed }) => !snoozed);
}

/** The items of each goal that has some, with the goals in the order they're given. */
function itemsByGoal(items: readonly InboxItem[]): readonly GoalItems[] {
  return [...Map.groupBy(items, ({ goal }) => goal.id).values()].flatMap((each) =>
    each.slice(0, 1).map(({ goal, today }) => ({ goal, today, items: each })),
  );
}

/** The same items, with each goal's habits in the order of some IDs and its new ones last. */
function inKeptOrder(items: readonly InboxItem[], order: readonly ItemId[]): readonly InboxItem[] {
  const places = new Map(order.map((id, place) => [id, place]));
  function placeOf({ id, kind }: InboxItem): number {
    return kind === "habit" ? (places.get(id) ?? order.length) : order.length + 1;
  }
  return itemsByGoal(items).flatMap((goal) =>
    goal.items.toSorted((one, other) => placeOf(one) - placeOf(other)),
  );
}

function changedItem(
  item: InboxItem,
  change: Exclude<InboxChange, { readonly kind: "unsnooze-all" }>,
): readonly InboxItem[] {
  if (change.kind === "check") {
    return [];
  }
  if (change.kind === "mark") {
    return item.kind === "habit" ? [{ ...item, ...withMark(item, change, item.today) }] : [item];
  }
  return [{ ...item, snoozed: change.snoozed }];
}

function withInboxChange(items: readonly InboxItem[], change: InboxChange): readonly InboxItem[] {
  return change.kind === "unsnooze-all"
    ? items.map((item) => ({ ...item, snoozed: false }))
    : items.flatMap((item) => (item.id === change.id ? changedItem(item, change) : [item]));
}

export type { GoalItems, InboxSource };
export { awakeItems, habitsAndDueItems, inboxItems, inKeptOrder, itemsByGoal, withInboxChange };
