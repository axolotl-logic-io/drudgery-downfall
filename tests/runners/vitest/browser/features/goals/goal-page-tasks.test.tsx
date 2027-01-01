import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import {
  DONE_TASK,
  mockGoalOverview,
} from "#tests/runners/vitest/browser/shared/goal-overview-test-kit.ts";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  SKETCH,
  STREAK_PASSAGE,
  STRETCH,
  TASKS_PASSAGE,
  TODAY,
} from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import { NO_DAYS } from "@/shared/constants/schedules.ts";
import { dayName } from "@/web/shared/utils/calendar-days.ts";
import { openGoalPage, setUpGoalPage } from "./render-goal-page-test-kit.tsx";

describe("the tasks on a goal's page", () => {
  beforeEach(async () => {
    await setUpGoalPage();
    mockGoalOverview();
  });

  function tasks(): Locator {
    return page.getByRole(...named("region", t("passages.kinds.task")));
  }

  function habits(): Locator {
    return page.getByRole(...named("region", t("passages.kinds.habit")));
  }

  test("the add dialog opens on an empty field, adds the task, closes and offers Undo", async () => {
    const addTask = t("taskWords.addTask");
    const opener = page.getByRole(...named("button", addTask));
    const dialog = page.getByRole(...named("dialog", addTask));
    const field = dialog.getByRole(...named("textbox", t("taskWords.task")));
    vi.mocked(changeTaskAction).mockResolvedValue(
      savedWithHistory(FOX_GOAL.id, TASKS_PASSAGE.id, 1),
    );
    await openGoalPage();
    await opener.click();

    await expect.element(field).toHaveFocus();
    await expect.element(field).toHaveValue("");

    await field.fill("Read a chapter aloud");
    await userEvent.keyboard("{Enter}");

    expect(changeTaskAction).toHaveBeenLastCalledWith({
      goalId: FOX_GOAL.id,
      passageId: TASKS_PASSAGE.id,
      change: { kind: "add", text: "Read a chapter aloud", schedule: { days: NO_DAYS } },
    });
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(opener).toHaveFocus();
    await expect.element(page.getByText(t("taskWords.taskAdded"))).toBeVisible();

    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
    await page.getByRole(...named("button", t("passages.undo"))).click();

    expect(changeTaskAction).toHaveBeenLastCalledWith({
      goalId: FOX_GOAL.id,
      passageId: TASKS_PASSAGE.id,
      change: { kind: "undo", version: 1 },
    });
    await expect.element(page.getByText(t("passages.undoneChange"))).toBeVisible();
    await expect
      .element(page.getByRole(...named("button", t("passages.undo"))))
      .not.toBeInTheDocument();
  });

  test("hides every checked-off task, counts only open tasks, and keeps a habit that is done", async () => {
    await openGoalPage();

    await expect.element(tasks().getByText(t("taskWords.passageSize", { count: 4 }))).toBeVisible();
    await expect.element(habits().getByText(STRETCH)).toBeVisible();
    await expect.element(tasks().getByText(DONE_TASK.text)).not.toBeInTheDocument();
  });

  test("marking a habit's day shows at once and keeps focus on that day", async () => {
    function square(count: number): Locator {
      return habits().getByRole(
        ...named("button", t("goalHistory.square", { habit: SKETCH, day: dayName(TODAY), count })),
      );
    }
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await openGoalPage();
    square(0).element().focus();
    await userEvent.keyboard(" ");

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: FOX_GOAL.id, number: 2, date: TODAY, done: true },
    ]);
    await expect.element(square(1)).toHaveFocus();

    const takeBack = holdAction(vi.mocked(markHabitDayAction));
    await square(1).click();
    await page.getByRole(...named("menuitem", t("goalHistory.takeTime"))).click();

    await expect(takeBack.called).resolves.toStrictEqual([
      { goalId: FOX_GOAL.id, number: 2, date: TODAY, done: false },
    ]);
    await expect.element(square(0)).toHaveFocus();

    mark.answer(savedWithHistory(FOX_GOAL.id, STREAK_PASSAGE.id, 1));
    takeBack.answer(savedWithHistory(FOX_GOAL.id, STREAK_PASSAGE.id, 2));

    await expect.element(page.getByText(t("schedule.timeTaken"))).toBeVisible();
  });
});
