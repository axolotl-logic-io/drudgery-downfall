import type { ItemId, ItemKind } from "@/domain/features/home/home-items.ts";
import type { Aim } from "@/domain/features/schedules/schedule.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { AVERAGES } from "@/shared/constants/consistency.ts";

interface WeekdayShare {
  readonly done: number;
  readonly of: number;
  /** Whether the item is for this weekday. */
  readonly scheduled: boolean;
}

interface ItemAverage {
  readonly unit: keyof typeof AVERAGES;
  /** How often someone works on it, or undefined until it has enough days. */
  readonly average: number | undefined;
  /** The rolling average's points, from 0 for never to 1 for the most. */
  readonly line: readonly number[];
  /** The line's end minus its start, in the average's unit. */
  readonly change: number | undefined;
}

interface ItemConsistency {
  readonly id: ItemId;
  readonly kind: ItemKind;
  readonly name: string;
  readonly days: readonly number[];
  readonly aim: Aim | undefined;
  readonly weekdays: readonly WeekdayShare[];
  readonly average: ItemAverage;
  /** How much a tally, an essay or a Zotero list had in the last month. */
  readonly total: string | undefined;
}

/** A task is done once, so it has a date instead of an average. */
interface TaskConsistency {
  readonly id: ItemId;
  readonly kind: "task";
  readonly name: string;
  readonly days: readonly number[];
  readonly doneOn: LocalDate | null;
}

type MonitorItem =
  (ItemConsistency & { readonly kind: Exclude<ItemKind, "task"> }) | TaskConsistency;

interface GoalConsistency {
  readonly goal: { readonly id: GoalId; readonly name: string };
  readonly items: readonly MonitorItem[];
}

export type {
  GoalConsistency,
  ItemAverage,
  ItemConsistency,
  MonitorItem,
  TaskConsistency,
  WeekdayShare,
};
