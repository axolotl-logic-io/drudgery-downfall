import type { ItemRecord } from "@/domain/features/home/home-items.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import { awakeItems, inboxItems, withInboxChange } from "@/rules/features/inbox/inbox.ts";
import { isHabitDue } from "@/rules/features/schedules/schedule.ts";

const HASH_START = 2_166_136_261;
const HASH_STEP = 16_777_619;
const HASH_SHIFT = 15;

type InboxSource = Parameters<typeof inboxItems>[0];

/** What someone did to a suggested item, before the server saves it. */
type SuggestionChange =
  | { readonly kind: "check"; readonly checkedOff: boolean }
  | ({ readonly kind: "mark" } & Omit<MarkChange, "number">);

/** A number that looks random, and is always the same for the same text. */
function hashOf(text: string): number {
  let hash = HASH_START;
  for (const character of text) {
    hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), HASH_STEP);
    hash ^= hash >>> HASH_SHIFT;
  }
  return hash >>> 0;
}

function beforeToday(record: ItemRecord): ItemRecord {
  return record.ages[0] === 0
    ? { ...record, ages: record.ages.slice(1), times: record.times.slice(1) }
    : record;
}

/** The goals' items as they were this morning, before anyone worked on them. */
function atStartOfDay(source: InboxSource): InboxSource {
  const todayOf = new Map(source.goals.map(({ id, today }) => [id, today]));
  return {
    ...source,
    tasks: source.tasks.map((task) =>
      task.checkedOff && task.checkedOffOn === todayOf.get(task.goalId)
        ? { ...task, checkedOff: false, checkedOffOn: null }
        : task,
    ),
    records: source.records.map(beforeToday),
  };
}

function isForToday(item: InboxItem): boolean {
  return item.kind !== "habit" || isHabitDue(item.habit, item.today);
}

function hasUnmetAim(item: InboxItem): boolean {
  return item.kind === "habit" && item.habit.timesInPeriod < item.habit.aimTimes;
}

function suggestionFrom(items: readonly InboxItem[]): InboxItem | undefined {
  const forToday = items.filter(isForToday);
  const choices = forToday.length > 0 ? forToday : items.filter(hasUnmetAim);
  return choices
    .map((item) => ({ item, place: hashOf(`${item.today} ${item.id}`) }))
    .toSorted((one, other) => one.place - other.place)[0]?.item;
}

/** The Inbox drops a task and an essay once someone works on them, and keeps every habit. */
function afterWork(item: InboxItem): InboxItem {
  return item.kind === "task" ? { ...item, task: { ...item.task, checkedOff: true } } : item;
}

/**
 * One item for each goal that has something to do. It's for today, or without
 * such an item it's a habit that hasn't reached its aim. Snoozed items stay out.
 * The choice depends on the date and on how the day began, so a goal keeps its
 * suggestion all day, also once the item is done.
 */
function goalSuggestions(source: InboxSource): readonly InboxItem[] {
  const now = new Map(inboxItems(source).map((item) => [item.id, item]));
  const thisMorning = awakeItems(inboxItems(atStartOfDay(source)));
  return [...Map.groupBy(thisMorning, ({ goal }) => goal.id).values()].flatMap((items) => {
    const suggestion = suggestionFrom(items);
    return suggestion === undefined ? [] : [now.get(suggestion.id) ?? afterWork(suggestion)];
  });
}

function withSuggestionChange(item: InboxItem, change: SuggestionChange): InboxItem {
  if (change.kind === "check") {
    return item.kind === "task"
      ? { ...item, task: { ...item.task, checkedOff: change.checkedOff } }
      : item;
  }
  return item.kind === "habit"
    ? (withInboxChange([item], { ...change, id: item.id })[0] ?? item)
    : item;
}

export { goalSuggestions, withSuggestionChange };
