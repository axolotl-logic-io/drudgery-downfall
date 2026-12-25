import { describe, expect, test } from "vitest";
import { HOME_COPY } from "@/copy/features/home/home.ts";

describe("the copy of Home", () => {
  test.for([
    [1, "1 task"],
    [2, "2 tasks"],
  ] as const)("taskCount counts %i", ([count, text]) => {
    expect(HOME_COPY.taskCount(count)).toBe(text);
  });

  test.for([
    [1, "daily", "day"],
    [2, "daily", "days"],
    [1, "weekly", "week"],
    [2, "weekly", "weeks"],
    [1, "monthly", "month"],
    [2, "monthly", "months"],
  ] as const)("streakUnit of %i %s", ([streak, cadence, text]) => {
    expect(HOME_COPY.streakUnit(streak, cadence)).toBe(text);
  });

  test.for([
    [
      true,
      "To add a task that repeats daily, weekly or monthly, select Add recurring task below.",
    ],
    [
      false,
      "To add a task that repeats daily, weekly or monthly, first add a Tasks passage. Go to Grimoires, open a grimoire or select New grimoire, then select New passage.",
    ],
  ] as const)("noTasks when a passage can take one: %s", ([canAdd, text]) => {
    expect(HOME_COPY.noTasks(canAdd)).toBe(text);
  });
});
