import { describe, expect, test } from "vitest";
import { HISTORY } from "#storybook/shared/goal-history.ts";
import { HABIT, TALLY, TODAY } from "#storybook/shared/passages.ts";
import type { GoalHistory } from "@/domain/features/goals/goal-history.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { timesFrom } from "@/rules/features/schedules/schedule.ts";
import {
  type HistoryChange,
  markChange,
  withHistoryChange,
} from "@/web/features/goals/history-change.ts";

describe("a tally's new total for a day", () => {
  test.for([
    { name: "a day with no count", date: "2026-12-10", total: "75.5", sum: "4945.5" },
    { name: "a day outside the last seven", date: "2026-12-09", total: "500", sum: "4910" },
    { name: "zero", date: "2026-12-09", total: "0", sum: "4410" },
    { name: "less than zero", date: TODAY, total: "-10", sum: "4260" },
  ])("changes the day and the sum: $name", ({ date, total, sum }) => {
    const { tallies } = withHistoryChange(HISTORY, { kind: "tally", id: TALLY.id, date, total });
    const [tally] = tallies;

    expect(tally?.days.filter((day) => day.date === date)).toStrictEqual([{ date, total }]);
    expect(tally?.sum).toBe(sum);
  });
});

describe("a time of a repeatable task", () => {
  function change(date: LocalDate, done: boolean): HistoryChange {
    const [record] = HISTORY.habits;
    if (record === undefined) {
      throw new Error("The sample history has no habit");
    }
    return markChange(record, date, done);
  }

  function times({ habits }: GoalHistory, date: LocalDate): number {
    return timesFrom(habits.find(({ habit }) => habit.id === HABIT.id)?.days ?? [], date);
  }

  test.for([
    { name: "adds one", date: "2026-12-04", done: true, after: 3 },
    { name: "takes one back", date: "2026-12-04", done: false, after: 1 },
    { name: "starts a day", date: "2026-12-05", done: true, after: 1 },
    { name: "empties a day", date: "2026-12-07", done: false, after: 0 },
  ])("$name, and only once", ({ date, done, after }) => {
    const mark = change(date, done);
    const changed = withHistoryChange(HISTORY, mark);

    expect(times(changed, date)).toBe(after);
    expect(withHistoryChange(changed, mark)).toStrictEqual(changed);
  });
});
