import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import {
  DONE_TASK,
  FIRST_TASK,
  mockGoalOverview,
} from "#tests/runners/vitest/browser/shared/goal-overview-test-kit.ts";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { boxOf } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  SKETCH,
  SKETCH_ID,
  STREAK_PASSAGE,
  STRETCH,
  TASKS_PASSAGE,
} from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { openGoalPage, setUpGoalPage } from "./render-goal-page-test-kit.tsx";

describe("goal Overview", () => {
  beforeEach(setUpGoalPage);

  function tasks(): Locator {
    return page.getByRole(...named("region", t("passages.kinds.task")));
  }

  function habits(): Locator {
    return page.getByRole(...named("region", t("passages.kinds.habit")));
  }

  describe("the dialog that adds a task to a pinned collection", () => {
    const addTask = t("taskWords.addTask");

    function opener(): Locator {
      return tasks().getByRole(...named("button", addTask));
    }

    function dialog(): Locator {
      return page.getByRole(...named("dialog", addTask));
    }

    function field(): Locator {
      return dialog().getByRole(...named("textbox", t("taskWords.task")));
    }

    beforeEach(() => {
      mockGoalOverview();
      vi.mocked(changeTaskAction).mockResolvedValue(
        savedWithHistory(FOX_GOAL.id, TASKS_PASSAGE.id, 1),
      );
    });

    test("opens on an empty field, adds the task, closes and offers Undo in its collection", async () => {
      await openGoalPage();
      await opener().click();

      await expect.element(field()).toHaveFocus();
      await expect.element(field()).toHaveValue("");

      await field().fill("Read a chapter aloud");
      await userEvent.keyboard("{Enter}");

      expect(changeTaskAction).toHaveBeenLastCalledWith({
        goalId: FOX_GOAL.id,
        passageId: TASKS_PASSAGE.id,
        change: { kind: "add", text: "Read a chapter aloud", schedule: { days: EVERY_DAY } },
      });
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect.element(opener()).toHaveFocus();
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
  });

  describe("checked-off tasks in a pinned collection", () => {
    beforeEach(() => {
      mockGoalOverview();
    });

    test("hides every checked-off task, counts only open tasks, and keeps a habit that is done", async () => {
      await openGoalPage();

      await expect
        .element(tasks().getByText(t("taskWords.passageSize", { count: 4 })))
        .toBeVisible();
      await expect.element(habits().getByText(STRETCH)).toBeVisible();
      await expect.element(tasks().getByText(DONE_TASK.text)).not.toBeInTheDocument();

      const check = holdAction(vi.mocked(changeTaskAction));
      const sketch = habits().getByRole(
        ...named("button", t("schedule.addTime", { text: SKETCH })),
      );
      sketch.element().focus();
      await userEvent.keyboard(" ");

      await expect(check.called).resolves.toStrictEqual([
        {
          goalId: FOX_GOAL.id,
          passageId: STREAK_PASSAGE.id,
          change: { kind: "check", id: SKETCH_ID, checkedOff: true },
        },
      ]);

      await expect.element(sketch).toHaveFocus();

      check.answer(savedWithHistory(FOX_GOAL.id, STREAK_PASSAGE.id, 1));
    });
  });

  describe("dragging a task to another pinned collection", () => {
    function handleOf(task: Task): Locator {
      return tasks().getByRole(...named("button", t("reorder.reorder", { text: task.text })));
    }

    beforeEach(() => {
      mockGoalOverview();
    });

    test("drops a task on a habit in another pinned collection, just before it", async () => {
      const move = holdAction(vi.mocked(changeTaskAction));
      await openGoalPage();
      const habit = page
        .getByRole(...named("region", t("passages.kinds.habit")))
        .getByRole("listitem")
        .filter({ hasText: SKETCH });
      const { width } = await boxOf(habit);

      await userEvent.dragAndDrop(handleOf(FIRST_TASK), habit, {
        force: true,
        targetPosition: { x: width / 2, y: 2 },
      });

      await expect(move.called).resolves.toStrictEqual([
        {
          goalId: FOX_GOAL.id,
          passageId: TASKS_PASSAGE.id,
          change: {
            kind: "move",
            id: FIRST_TASK.id,
            destination: STREAK_PASSAGE.id,
            before: SKETCH_ID,
          },
        },
      ]);

      move.answer({ kind: "saved" });

      await expect.element(page.getByText(t("reorder.moved"))).toBeInTheDocument();
    });
  });
});
