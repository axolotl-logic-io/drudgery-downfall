import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  HABIT_GOALS,
  SKETCH,
  STREAK_GOAL,
  STREAK_PASSAGE_ID,
  STRETCH,
  TODAY,
} from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import { HabitsWidget } from "@/web/features/streaks/habits-widget.tsx";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

const TASK_PASSAGES: StreakTaskPassages = {
  choices: [
    {
      goalId: STREAK_GOAL.id,
      goalName: STREAK_GOAL.name,
      id: STREAK_PASSAGE_ID,
    },
  ],
  defaultId: STREAK_PASSAGE_ID,
};

const CALL = "Call grandma";
const EARLIER = "2026-11-23";
const ALREADY_DONE = "2026-11-22";

function addButton(): Locator {
  return page.getByRole(...named("button", t("home.addTask")));
}

function taskField(): Locator {
  return page.getByRole(...named("textbox", t("habitWords.task")));
}

describe("adding a habit from Home", () => {
  test("canceling discards the draft and restores focus to Add", async () => {
    await renderInSite(<HabitsWidget goals={HABIT_GOALS} taskPassages={TASK_PASSAGES} />);
    await addButton().click();
    await taskField().fill(CALL);
    const dialog = page.getByRole(...named("dialog", t("home.addTask")));
    await dialog.getByRole(...named("button", t("home.cancel"))).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(addButton()).toHaveFocus();

    await addButton().click();

    await expect.element(taskField()).toHaveValue("");
  });
});

describe("a habit's last seven days", () => {
  function square(date: string, count: number): Locator {
    return page.getByRole(
      ...named("button", t("goalHistory.square", { habit: SKETCH, day: dayName(date), count })),
    );
  }

  test.for([
    { name: "today", date: TODAY, before: 0, status: t("schedule.timeAdded") },
    {
      name: "an earlier day",
      date: EARLIER,
      before: 0,
      status: t("schedule.timeAddedOn", { day: dayName(EARLIER) }),
    },
  ])("selecting $name adds one time and offers Undo", async ({ date, before, status }) => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(<HabitsWidget goals={HABIT_GOALS} taskPassages={TASK_PASSAGES} />);
    await square(date, before).click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 2, date, done: true },
    ]);
    await expect.element(square(date, before + 1)).toBeVisible();

    mark.answer(savedWithHistory(STREAK_GOAL.id, STREAK_PASSAGE_ID, 3));

    await expect.element(page.getByText(status)).toBeVisible();
    await expect.element(page.getByRole(...named("button", t("passages.undo")))).toBeVisible();
  });

  test("a day it was already done can lose its time", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(<HabitsWidget goals={HABIT_GOALS} taskPassages={TASK_PASSAGES} />);
    await square(ALREADY_DONE, 1).click();
    await page.getByRole(...named("menuitem", t("goalHistory.takeTime"))).click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 2, date: ALREADY_DONE, done: false },
    ]);
    await expect.element(square(ALREADY_DONE, 0)).toHaveFocus();

    mark.answer(savedWithHistory(STREAK_GOAL.id, STREAK_PASSAGE_ID, 3));

    await expect
      .element(page.getByText(t("schedule.timeTakenOn", { day: dayName(ALREADY_DONE) })))
      .toBeVisible();
  });

  test("counts the days in a row that met the aim", async () => {
    await renderInSite(<HabitsWidget goals={HABIT_GOALS} taskPassages={TASK_PASSAGES} />);
    const stretch = page
      .getByRole(...named("table", t("home.habitsOf", { goal: STREAK_GOAL.name })))
      .getByRole("row")
      .filter({ hasText: STRETCH });

    await expect
      .element(stretch.getByText(t("schedule.count.daily", { times: 1, aim: 1 })))
      .toBeVisible();
    await expect.element(stretch.getByText("4", { exact: true })).toBeVisible();
  });
});
